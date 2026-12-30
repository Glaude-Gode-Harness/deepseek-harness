/* Will Run motion study: deterministic arcade controls, not a vehicle simulator. */
(function (root) {
  "use strict";

  const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
  const finite = (value, fallback) => Number.isFinite(Number(value)) ? Number(value) : fallback;
  const DEFAULTS = Object.freeze({
    maxSpeed: 14,
    acceleration: 7.6,
    braking: 10,
    drag: 0.35,
    speedDrag: 0.035,
    minimumLiftSpeed: 3.2,
    liftRampSpeed: 1.6,
    liftStrength: 42,
    gravity: 9,
    gravitySlope: 0.045,
    brakePitch: 40,
    pitchResponse: 7,
    trickAngle: 10,
    sweetMin: 60,
    sweetMax: 70,
    loopAngle: 102,
    maxPitch: 110,
    bankDelay: 1.2,
    pointsPerSecond: 100,
    roadHalfWidth: 4.7,
    steeringStrength: 0.24,
    steeringResponse: 8,
    steeringBarMax: 24,
    steeringBarMin: 18,
    headingResponse: 5.5,
    leanResponse: 6,
    integrationStep: 1 / 120
  });

  class WillRunPhysics {
    constructor(options) {
      this.options = Object.assign({}, DEFAULTS, options || {});
      this.state = {};
      this.reset();
    }

    reset() {
      return this._initialize(0);
    }

    restart() {
      return this._initialize(this.state.bankedScore || 0);
    }

    _initialize(bankedScore) {
      Object.assign(this.state, {
        time: 0,
        speed: 0,
        pitch: 0,
        pitchRate: 0,
        laneX: 0,
        laneRate: 0,
        steerAngle: 0,
        heading: 0,
        lean: 0,
        distance: 0,
        liveScore: 0,
        bankedScore,
        sweetSpot: false,
        multiplier: 1,
        wheelieActive: false,
        landingTime: 0,
        crashed: false,
        crashReason: "",
        throttle: 0,
        brake: 0,
        steer: 0
      });
      return this.state;
    }

    step(dt, input) {
      const s = this.state;
      const events = [];
      const duration = clamp(finite(dt, 0), 0, 0.25);
      if (!duration || s.crashed) return { state: s, events };
      const controls = input || {};
      s.throttle = clamp(finite(controls.throttle, 0), 0, 1);
      s.brake = clamp(finite(controls.brake, 0), 0, 1);
      s.steer = clamp(finite(controls.steer, 0), -1, 1);
      // Bound each integration interval so the same input stream behaves
      // consistently across normal 30/60/120 Hz display refresh rates.
      let remaining = duration;
      while (remaining > 1e-10 && !s.crashed) {
        const h = Math.min(remaining, this.options.integrationStep);
        this._integrate(h, events);
        remaining -= h;
      }
      return { state: s, events };
    }

    _integrate(dt, events) {
      const s = this.state;
      const p = this.options;
      s.time += dt;
      const drive = s.throttle * (1 - s.brake);
      s.speed = clamp(s.speed + (
        p.acceleration * drive - p.braking * s.brake - p.drag - p.speedDrag * s.speed
      ) * dt, 0, p.maxSpeed);

      const liftAvailable = clamp((s.speed - p.minimumLiftSpeed) / p.liftRampSpeed, 0, 1);
      const targetPitchRate = p.liftStrength * drive * liftAvailable
        - p.gravity - p.gravitySlope * s.pitch - p.brakePitch * s.brake;
      s.pitchRate += (targetPitchRate - s.pitchRate) * (1 - Math.exp(-p.pitchResponse * dt));
      s.pitch = clamp(s.pitch + s.pitchRate * dt, 0, Math.max(p.maxPitch, p.loopAngle + 3));
      if (s.pitch === 0 && s.pitchRate < 0) s.pitchRate = 0;

      // The bar assembly turns before the bike changes course. This bounded
      // heading model keeps short swerves responsive and returns the bike to
      // the road direction when the rider releases steering.
      const speedRatio = s.speed / p.maxSpeed;
      const barLimit = p.steeringBarMax + (p.steeringBarMin - p.steeringBarMax) * speedRatio;
      s.steerAngle += (s.steer * barLimit - s.steerAngle) * (1 - Math.exp(-p.steeringResponse * dt));
      const liftRatio = clamp(s.pitch / p.loopAngle, 0, 1);
      const headingTarget = (s.steerAngle / barLimit) * p.steeringStrength
        * clamp(s.speed / 1.5, 0, 1) * (1 - 0.16 * liftRatio);
      s.heading += (headingTarget - s.heading)
        * (1 - Math.exp(-p.headingResponse * (1 - 0.12 * liftRatio) * dt));
      s.laneRate = Math.sin(s.heading) * s.speed;
      s.laneX += s.laneRate * dt;
      s.distance += Math.cos(s.heading) * s.speed * dt;

      const leanTarget = (s.steerAngle / barLimit) * (4 + 13 * speedRatio)
        * clamp(s.speed / 3.5, 0, 1) * (1 - 0.2 * liftRatio);
      s.lean += (leanTarget - s.lean) * (1 - Math.exp(-p.leanResponse * dt));

      if (s.pitch >= p.loopAngle) {
        this._crash("loop-out", events);
        return;
      }
      if (Math.abs(s.laneX) >= p.roadHalfWidth) {
        s.laneX = Math.sign(s.laneX) * p.roadHalfWidth;
        this._crash("road-edge", events);
        return;
      }

      const wasWheelie = s.wheelieActive;
      s.wheelieActive = s.pitch >= p.trickAngle;
      s.sweetSpot = s.wheelieActive && s.pitch >= p.sweetMin && s.pitch <= p.sweetMax;
      s.multiplier = s.sweetSpot ? 2 : 1;
      if (s.wheelieActive && !wasWheelie) events.push({ type: "wheelie-start" });
      if (!s.wheelieActive && wasWheelie) events.push({ type: "wheelie-end" });

      if (s.wheelieActive) {
        s.liveScore += p.pointsPerSecond * s.multiplier * clamp(s.speed / 5, 0, 1) * dt;
        s.landingTime = 0;
      } else if (s.liveScore > 0) {
        // Auto-bank only after the front wheel is grounded and the rider
        // holds a steady line continuously. Merely crossing below 10°
        // stops earning points; it does not immediately bank the combo.
        const cleanLanding = s.pitch <= 0.5 && Math.abs(s.steer) <= 0.15 && Math.abs(s.laneRate) <= 0.35;
        s.landingTime = cleanLanding ? s.landingTime + dt : 0;
        if (s.landingTime + 1e-9 >= p.bankDelay) {
          const amount = Math.floor(s.liveScore);
          s.bankedScore += amount;
          s.liveScore = 0;
          s.landingTime = 0;
          events.push({ type: "bank", amount });
        }
      } else {
        s.landingTime = 0;
      }
    }

    _crash(reason, events) {
      const s = this.state;
      const lost = Math.floor(s.liveScore);
      s.crashed = true;
      s.crashReason = reason;
      s.speed = 0;
      s.pitchRate = 0;
      s.laneRate = 0;
      s.liveScore = 0;
      s.landingTime = 0;
      s.sweetSpot = false;
      s.multiplier = 1;
      s.wheelieActive = false;
      events.push({ type: "crash", reason, lost });
    }
  }

  WillRunPhysics.defaults = DEFAULTS;
  root.WillRunPhysics = WillRunPhysics;
  if (typeof module !== "undefined" && module.exports) module.exports = WillRunPhysics;
})(typeof window !== "undefined" ? window : globalThis);
