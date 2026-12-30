/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef, useMemo, useCallback, FormEvent } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  MessageSquare, 
  Mic, 
  Menu as MenuIcon, 
  Send,
  User,
  Settings,
  Grid,
  Volume2,
  Check,
  Activity,
  Target,
  Zap,
  Flag,
  Briefcase,
  UserCheck,
  ArrowLeft,
  Terminal,
  Database,
  ShieldAlert,
  ShieldCheck,
  Sun,
  Moon,
  Palette
} from 'lucide-react';
import {
  GeminiLiveVoiceClient,
  requestGeminiChat,
  requestGeminiTTS,
} from './lib/geminiVoice';
import { fetchGovernanceState } from './lib/governanceApi';
import { fetchMemoryWatchdogState } from './lib/memoryWatchdogApi';
import type {
  AssistantUIAction,
  GovernanceSnapshot,
  ProductTierId,
} from '../shared/governanceTypes';
import type { MemoryWatchdogSnapshot } from '../shared/memoryWatchdogTypes';
import type { DesignThemeConfig } from '../shared/uiShellTokens';
import {
  applyThemeTokensToDocument,
  loadSavedDesignTheme,
  saveDesignTheme,
  toggleColorSchemePreservingAccent,
} from './lib/themeEngine';
import {
  MarketplaceHubOverlay,
  type MarketplaceTab,
} from './components/MarketplaceHubOverlay';
import { ProductPreviewModal } from './components/ProductPreviewModal';
import { DeveloperLabOverlay } from './components/DeveloperLabOverlay';
import { CentralizedMemoryOverlay } from './components/CentralizedMemoryOverlay';
import { WatchdogCommandOverlay } from './components/WatchdogCommandOverlay';
import { DesignSettingsOverlay } from './components/DesignSettingsOverlay';
import { RallyStageOverlay } from './components/RallyStageOverlay';
import { notifyLeavingRallyStage } from './lib/rallyStageApi';
import {
  AdminLeftDrawer,
  UserRightDrawer,
  NotificationCanvasModal,
  FullScreenAppCanvas,
  DesktopContextHoverMenu,
} from './components/ShellDrawersAndCanvas';
import {
  DEFAULT_STYLE_SHEET_CONTROLS,
  SAMPLE_DEVELOPER_MANIFESTS,
  STYLE_CONTROLS_STORAGE_KEY,
  type DeveloperUIActionManifest,
  type UIStyleSheetControls,
  type UIViewportMode,
} from '../shared/uiShellSpec';
import type { DevLabWorkspaceView } from './types/devLab';

type SystemStatus =
  | "connected"
  | "listening"
  | "processing"
  | "speaking"
  | "error"
  | "offline";

type AppMode = "voice" | "chat" | "visual" | "apps" | "marketplace" | "developer_lab" | "memory" | "watchdog" | "design_settings" | "rally_stage" | "voice_settings" | "disc_settings" | "intent_settings" | "workspace_detail";

interface Message {
  id: string;
  role: 'user' | 'agent';
  text: string;
  timestamp: Date;
}

interface DISCProfile {
  dominance: number;
  influence: number;
  steadiness: number;
  conscientiousness: number;
}

const WorkspaceAppsOverlay = ({ onClose, onSelectApp }: { onClose: () => void; onSelectApp: (appName: string) => void }) => {
  const apps = [
    { 
      name: 'Gmail', 
      color: '#EA4335',
      icon: (
        <svg viewBox="0 0 24 24" className="w-8 h-8">
          <path fill="#EA4335" d="M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4l-8 5-8-5V6l8 5 8-5v2z"/>
        </svg>
      )
    },
    { 
      name: 'Drive', 
      color: '#34A853',
      icon: (
        <svg viewBox="0 0 24 24" className="w-8 h-8">
          <path fill="#FBBC04" d="M9.25 5.25l-4.5 7.75h9l-4.5-7.75z"/>
          <path fill="#34A853" d="M14.75 13l-4.5 7.75h9l-4.5-7.75z"/>
          <path fill="#4285F4" d="M18.5 5.25l-4.5 7.75h9l-4.5-7.75z"/>
        </svg>
      )
    },
    { 
      name: 'Docs', 
      color: '#4285F4',
      icon: (
        <svg viewBox="0 0 24 24" className="w-8 h-8">
          <path fill="#4285F4" d="M16 2H8C6.9 2 6 2.9 6 4v16c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-1 14H9v-2h6v2zm0-4H9v-2h6v2zm0-4H9V6h6v2z"/>
        </svg>
      )
    },
    { 
      name: 'Sheets', 
      color: '#0F9D58',
      icon: (
        <svg viewBox="0 0 24 24" className="w-8 h-8">
          <path fill="#0F9D58" d="M16 2H8C6.9 2 6 2.9 6 4v16c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-1 14H9v-2h6v2zm0-4H9v-2h6v2zm0-4H9V6h6v2z"/>
          <path fill="white" opacity="0.3" d="M7 7h10v10H7z"/>
        </svg>
      )
    },
    { 
      name: 'Slides', 
      color: '#F4B400',
      icon: (
        <svg viewBox="0 0 24 24" className="w-8 h-8">
          <path fill="#F4B400" d="M16 2H8C6.9 2 6 2.9 6 4v16c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-1 14H9v-2h6v2zm0-4H9v-2h6v2zm0-4H9V6h6v2z"/>
          <circle fill="white" opacity="0.3" cx="12" cy="12" r="3"/>
        </svg>
      )
    },
    { 
      name: 'Calendar', 
      color: '#4285F4',
      icon: (
        <svg viewBox="0 0 24 24" className="w-8 h-8">
          <path fill="#4285F4" d="M19 4h-1V2h-2v2H8V2H6v2H5c-1.11 0-1.99.9-1.99 2L3 20c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 16H5V9h14v11z"/>
          <text x="12" y="17" fill="#4285F4" fontSize="8" fontWeight="bold" textAnchor="middle">31</text>
        </svg>
      )
    },
    { 
      name: 'Meet', 
      color: '#00AC47',
      icon: (
        <svg viewBox="0 0 24 24" className="w-8 h-8">
          <path fill="#00AC47" d="M15 8v8H5V8h10m1-2H4c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2v-3.5l4 4v-11l-4 4V8c0-1.1-.9-2-2-2z"/>
        </svg>
      )
    },
    { 
      name: 'Keep', 
      color: '#FBBC04',
      icon: (
        <svg viewBox="0 0 24 24" className="w-8 h-8">
          <path fill="#FBBC04" d="M9 21c0 .55.45 1 1 1h4c.55 0 1-.45 1-1v-1H9v1zm3-19C8.14 2 5 5.14 5 9c0 2.38 1.19 4.47 3 5.74V17c0 .55.45 1 1 1h6c.55 0 1-.45 1-1v-2.26c1.81-1.27 3-3.36 3-5.74 0-3.86-3.14-7-7-7z"/>
        </svg>
      )
    },
  ];

  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      className="relative z-20 w-full md:max-w-2xl lg:max-w-5xl mx-0 md:mx-4 p-6 md:p-10 rounded-none md:rounded-[2rem] bg-[var(--aios-surface-shell)] backdrop-blur-2xl border-y md:border border-[var(--aios-border-subtle)] shadow-[0_32px_64px_-16px_rgba(0,0,0,0.65)]"
    >
      <div className="text-center mb-10">
        <div className="inline-flex items-center justify-center p-3 bg-emerald-500/15 border border-emerald-400/20 rounded-2xl mb-4">
          <Grid className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
        </div>
        <h2 className="text-3xl font-bold text-slate-900 dark:text-slate-100 tracking-tight font-display">Google Workspace</h2>
        <p className="text-slate-600 dark:text-slate-400 mt-2">Intent recognized: Opening productivity suite</p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 md:gap-8">
        {apps.map((app) => (
          <button 
            key={app.name}
            onClick={() => onSelectApp(app.name)}
            className="flex flex-col items-center gap-3 group transition-all"
          >
            <div 
              className="w-20 h-20 rounded-3xl bg-slate-900/[0.06] dark:bg-white/[0.06] flex items-center justify-center border border-[var(--aios-border-subtle)] group-hover:bg-white/[0.11] group-hover:border-emerald-400/35 group-hover:-translate-y-1 transition-all duration-200"
            >
              <div className="transform group-hover:scale-110 transition-transform duration-200">
                {app.icon}
              </div>
            </div>
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 group-hover:text-white transition-colors">{app.name}</span>
          </button>
        ))}
      </div>

      <div className="mt-12 pt-8 border-t border-[var(--aios-border-subtle)] flex justify-center">
        <button 
          onClick={onClose}
          className="text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white text-sm font-semibold transition-colors"
        >
          Cancel
        </button>
      </div>
    </motion.div>
  );
};

const WorkspaceDetailOverlay = ({ 
  stateName, 
  userName, 
  onClose,
  onOpenIdentity,
  onOpenIntent,
  onOpenActions,
  onOpenOutcome
}: { 
  stateName: string; 
  userName: string; 
  onClose: () => void;
  onOpenIdentity: () => void;
  onOpenIntent: () => void;
  onOpenActions: () => void;
  onOpenOutcome: () => void;
}) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] bg-zinc-900/95 backdrop-blur-3xl flex flex-col"
    >
      {/* Top Bar */}
      <div className="p-8 flex justify-between items-start">
        <div className="px-6 py-3 bg-slate-900/15 dark:bg-white/20 backdrop-blur-md rounded-full border border-[var(--aios-border-subtle)] shadow-2xl">
          <span className="text-white font-black tracking-tighter uppercase text-sm">{stateName}</span>
        </div>
        <div className="px-6 py-3 bg-slate-900/15 dark:bg-white/20 backdrop-blur-md rounded-full border border-[var(--aios-border-subtle)] flex items-center gap-3 shadow-2xl">
          <div className="w-8 h-8 rounded-full bg-emerald-500 flex items-center justify-center text-xs font-black text-white shadow-lg shadow-emerald-500/20">
            {userName.charAt(0).toUpperCase()}
          </div>
          <span className="text-white font-black tracking-tighter uppercase text-sm">{userName}</span>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex items-center justify-center p-12 relative overflow-hidden">
        <div className="text-center relative z-10">
          <motion.div 
            animate={{ 
              scale: [1, 1.2, 1],
              opacity: [0.3, 0.6, 0.3]
            }}
            transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
            className="w-96 h-96 rounded-full bg-emerald-500/20 blur-[120px] absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2"
          />
          <h1 className="text-8xl md:text-[12rem] font-black text-white/5 tracking-tighter uppercase select-none leading-none">
            {stateName}
          </h1>
          <div className="mt-8 flex flex-col items-center gap-4">
            <div className="h-1 w-24 bg-emerald-500/30 rounded-full" />
            <p className="text-emerald-500 font-mono text-xs tracking-[0.5em] uppercase font-bold">
              Workspace Active State
            </p>
          </div>
        </div>
        
        {/* Decorative elements */}
        <div className="absolute top-1/4 left-1/4 w-1 h-1 bg-slate-900/15 dark:bg-white/20 rounded-full blur-sm animate-pulse" />
        <div className="absolute bottom-1/3 right-1/4 w-2 h-2 bg-emerald-500/20 rounded-full blur-md animate-bounce" style={{ animationDuration: '3s' }} />
      </div>

      {/* Bottom Controls */}
      <div className="p-12 flex justify-between items-end">
        <button 
          onClick={onClose}
          className="w-20 h-20 rounded-3xl bg-slate-900/5 dark:bg-white/5 hover:bg-slate-900/10 dark:hover:bg-white/10 backdrop-blur-md border border-[var(--aios-border-subtle)] flex items-center justify-center text-white transition-all hover:scale-110 active:scale-90 group shadow-2xl"
        >
          <ArrowLeft className="w-10 h-10 group-hover:-translate-x-1 transition-transform" />
        </button>

        <div className="relative">
          <AnimatePresence>
            {isMenuOpen && (
              <motion.div 
                initial={{ opacity: 0, y: 20, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 20, scale: 0.9 }}
                className="absolute bottom-28 right-0 w-72 bg-zinc-900/80 backdrop-blur-3xl border border-[var(--aios-border-subtle)] rounded-[2.5rem] p-4 space-y-2 shadow-[0_32px_64px_-12px_rgba(0,0,0,0.5)]"
              >
                <button 
                  onClick={() => { onOpenIdentity(); setIsMenuOpen(false); }}
                  className="w-full p-5 rounded-2xl hover:bg-slate-900/10 dark:hover:bg-white/10 text-white text-left font-black tracking-widest uppercase text-xs flex items-center gap-4 transition-colors group"
                >
                  <div className="w-10 h-10 rounded-xl bg-slate-900/5 dark:bg-white/5 flex items-center justify-center group-hover:bg-emerald-500 transition-colors">
                    <User className="w-5 h-5" />
                  </div>
                  View Identity
                </button>
                <button 
                  onClick={() => { onOpenIntent(); setIsMenuOpen(false); }}
                  className="w-full p-5 rounded-2xl hover:bg-slate-900/10 dark:hover:bg-white/10 text-white text-left font-black tracking-widest uppercase text-xs flex items-center gap-4 transition-colors group"
                >
                  <div className="w-10 h-10 rounded-xl bg-slate-900/5 dark:bg-white/5 flex items-center justify-center group-hover:bg-emerald-500 transition-colors">
                    <Target className="w-5 h-5" />
                  </div>
                  Intent Menu
                </button>
                <button 
                  onClick={() => { onOpenActions(); setIsMenuOpen(false); }}
                  className="w-full p-5 rounded-2xl hover:bg-slate-900/10 dark:hover:bg-white/10 text-white text-left font-black tracking-widest uppercase text-xs flex items-center gap-4 transition-colors group"
                >
                  <div className="w-10 h-10 rounded-xl bg-slate-900/5 dark:bg-white/5 flex items-center justify-center group-hover:bg-emerald-500 transition-colors">
                    <Zap className="w-5 h-5" />
                  </div>
                  Actions Menu
                </button>
                <button 
                  onClick={() => { onOpenOutcome(); setIsMenuOpen(false); }}
                  className="w-full p-5 rounded-2xl hover:bg-slate-900/10 dark:hover:bg-white/10 text-white text-left font-black tracking-widest uppercase text-xs flex items-center gap-4 transition-colors group"
                >
                  <div className="w-10 h-10 rounded-xl bg-slate-900/5 dark:bg-white/5 flex items-center justify-center group-hover:bg-emerald-500 transition-colors">
                    <Flag className="w-5 h-5" />
                  </div>
                  Outcome Menu
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          <button 
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            className={`w-20 h-20 rounded-3xl backdrop-blur-md border border-[var(--aios-border-subtle)] flex items-center justify-center text-white transition-all hover:scale-110 active:scale-90 shadow-2xl ${isMenuOpen ? 'bg-emerald-500' : 'bg-slate-900/5 dark:bg-white/5 hover:bg-slate-900/10 dark:hover:bg-white/10'}`}
          >
            <Settings className={`w-10 h-10 transition-transform duration-700 ${isMenuOpen ? 'rotate-180' : ''}`} />
          </button>
        </div>
      </div>
    </motion.div>
  );
};

const VoiceSettingsOverlay = ({ 
  currentVoice, 
  onSelect, 
  onClose 
}: { 
  currentVoice: string; 
  onSelect: (voice: string) => void; 
  onClose: () => void;
}) => {
  const voices = [
    { id: 'Kore', name: 'Kore', description: 'Balanced and professional' },
    { id: 'Puck', name: 'Puck', description: 'Energetic and bright' },
    { id: 'Charon', name: 'Charon', description: 'Deep and authoritative' },
    { id: 'Fenrir', name: 'Fenrir', description: 'Warm and calm' },
    { id: 'Zephyr', name: 'Zephyr', description: 'Light and airy' },
  ];

  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      className="relative z-20 w-full md:max-w-2xl lg:max-w-5xl mx-0 md:mx-4 p-6 md:p-10 rounded-none md:rounded-[2rem] bg-[var(--aios-surface-shell)] backdrop-blur-2xl border-y md:border border-[var(--aios-border-subtle)] shadow-[0_32px_64px_-16px_rgba(0,0,0,0.65)]"
    >
      <div className="text-center mb-10">
        <div className="inline-flex items-center justify-center p-3 bg-emerald-500/15 border border-emerald-400/20 rounded-2xl mb-4">
          <Volume2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
        </div>
        <h2 className="text-3xl font-bold text-slate-900 dark:text-slate-100 tracking-tight font-display">Voice Settings</h2>
        <p className="text-slate-600 dark:text-slate-400 mt-1 text-sm">Select your preferred system voice</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {voices.map((voice) => (
          <button
            key={voice.id}
            onClick={() => onSelect(voice.id)}
            className={`w-full flex flex-col items-start gap-2 p-5 rounded-2xl border transition-all relative ${
              currentVoice === voice.id 
                ? 'bg-emerald-500/12 border-emerald-400/40' 
                : 'bg-slate-900/[0.04] dark:bg-white/[0.04] border-[var(--aios-border-subtle)] hover:bg-slate-900/[0.08] dark:hover:bg-white/[0.08]'
            }`}
          >
            <div className="flex items-center justify-between w-full">
              <span className={`font-bold text-lg ${currentVoice === voice.id ? 'text-emerald-700 dark:text-emerald-300' : 'text-slate-900 dark:text-slate-100'}`}>
                {voice.name}
              </span>
              {currentVoice === voice.id && (
                <div className="bg-emerald-500 rounded-full p-1">
                  <Check className="w-3 h-3 text-slate-950" />
                </div>
              )}
            </div>
            <span className="text-xs text-slate-600 dark:text-slate-400 leading-tight text-left">{voice.description}</span>
          </button>
        ))}
      </div>

      <div className="mt-8 pt-6 border-t border-[var(--aios-border-subtle)]">
        <button 
          onClick={onClose}
          className="w-full py-3 bg-emerald-500 text-slate-950 font-bold rounded-xl hover:bg-emerald-400 transition-all"
        >
          Done
        </button>
      </div>
    </motion.div>
  );
};

const DISCSettingsOverlay = ({ 
  profile, 
  onChange, 
  onClose 
}: { 
  profile: DISCProfile; 
  onChange: (key: keyof DISCProfile, value: number) => void; 
  onClose: () => void;
}) => {
  const traits: { key: keyof DISCProfile; label: string; color: string; description: string }[] = [
    { key: 'dominance', label: 'Dominance', color: '#EF4444', description: 'Direct, results-oriented, and firm' },
    { key: 'influence', label: 'Influence', color: '#F59E0B', description: 'Outgoing, enthusiastic, and optimistic' },
    { key: 'steadiness', label: 'Steadiness', color: '#10B981', description: 'Patient, accommodating, and humble' },
    { key: 'conscientiousness', label: 'Conscientiousness', color: '#3B82F6', description: 'Analytical, reserved, and precise' },
  ];

  // Simple Radar Chart Calculation
  const size = 200;
  const center = size / 2;
  const radius = size * 0.4;
  
  const getPoint = (value: number, angle: number) => {
    const r = (value / 10) * radius;
    const x = center + r * Math.cos(angle);
    const y = center + r * Math.sin(angle);
    return `${x},${y}`;
  };

  const points = traits.map((t, i) => getPoint(profile[t.key], (i * Math.PI * 2) / 4 - Math.PI / 2)).join(' ');

  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      className="relative z-20 w-full md:max-w-4xl lg:max-w-6xl mx-0 md:mx-4 p-6 md:p-10 rounded-none md:rounded-[2rem] bg-[var(--aios-surface-shell)] backdrop-blur-2xl border-y md:border border-[var(--aios-border-subtle)] shadow-[0_32px_64px_-16px_rgba(0,0,0,0.65)] flex flex-col md:flex-row gap-10 max-h-[82vh] overflow-y-auto"
    >
      <div className="flex-1">
        <div className="mb-8">
          <div className="inline-flex items-center justify-center p-3 bg-emerald-500/15 border border-emerald-400/20 rounded-2xl mb-4">
            <Activity className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
          </div>
          <h2 className="text-3xl font-bold text-slate-900 dark:text-slate-100 tracking-tight font-display">DISC Profile</h2>
          <p className="text-slate-600 dark:text-slate-400 mt-1 text-sm">Adjust behavioral personality traits</p>
        </div>

        <div className="space-y-6">
          {traits.map((trait) => (
            <div key={trait.key} className="space-y-2">
              <div className="flex justify-between items-end">
                <div>
                  <span className="font-bold text-slate-900 dark:text-slate-100">{trait.label}</span>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-none mt-1">{trait.description}</p>
                </div>
                <span className="text-sm font-mono font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">{profile[trait.key]}</span>
              </div>
              <input 
                type="range" 
                min="1" 
                max="10" 
                step="1"
                value={profile[trait.key]}
                onChange={(e) => onChange(trait.key, parseInt(e.target.value))}
                className="w-full h-1.5 bg-slate-900/12 dark:bg-white/15 rounded-lg appearance-none cursor-pointer accent-emerald-400"
              />
            </div>
          ))}
        </div>

        <div className="mt-10 pt-6 border-t border-[var(--aios-border-subtle)]">
          <button 
            onClick={onClose}
            className="w-full py-3.5 bg-emerald-500 text-slate-950 font-bold rounded-xl hover:bg-emerald-400 transition-all"
          >
            Save Profile
          </button>
        </div>
      </div>

      <div className="w-full md:w-80 flex flex-col items-center justify-center bg-slate-900/[0.04] dark:bg-white/[0.04] rounded-2xl p-8 border border-[var(--aios-border-subtle)]">
        <div className="relative w-full aspect-square flex items-center justify-center">
          <svg width={size} height={size} className="overflow-visible">
            {[2, 4, 6, 8, 10].map((v) => (
              <circle 
                key={v} 
                cx={center} 
                cy={center} 
                r={(v / 10) * radius} 
                fill="none" 
                stroke="rgba(148, 163, 184, 0.22)" 
                strokeWidth="1" 
              />
            ))}
            {traits.map((_, i) => {
              const angle = (i * Math.PI * 2) / 4 - Math.PI / 2;
              return (
                <line 
                  key={i}
                  x1={center}
                  y1={center}
                  x2={center + radius * Math.cos(angle)}
                  y2={center + radius * Math.sin(angle)}
                  stroke="rgba(148, 163, 184, 0.22)"
                  strokeWidth="1"
                />
              );
            })}
            <polygon 
              points={points} 
              fill="rgba(16, 185, 129, 0.24)" 
              stroke="#34d399" 
              strokeWidth="2.5" 
              strokeLinejoin="round"
            />
            {traits.map((t, i) => {
              const angle = (i * Math.PI * 2) / 4 - Math.PI / 2;
              const x = center + (radius + 25) * Math.cos(angle);
              const y = center + (radius + 25) * Math.sin(angle);
              return (
                <text 
                  key={t.key}
                  x={x}
                  y={y}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  className="text-[11px] font-bold fill-slate-300"
                >
                  {t.label[0]}
                </text>
              );
            })}
          </svg>
        </div>
        <div className="mt-8 grid grid-cols-2 gap-4 w-full">
          {traits.map(t => (
            <div key={t.key} className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full" style={{ backgroundColor: t.color }} />
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{t.label}</span>
            </div>
          ))}
        </div>
      </div>
    </motion.div>
  );
};

const IntentSettingsOverlay = ({ 
  agentIntent, 
  userIntent, 
  desiredOutcome,
  agentName,
  agentCompany,
  agentRole,
  onAgentIntentChange, 
  onUserIntentChange, 
  onDesiredOutcomeChange,
  onAgentNameChange,
  onAgentCompanyChange,
  onAgentRoleChange,
  onClose 
}: { 
  agentIntent: string; 
  userIntent: string; 
  desiredOutcome: string;
  agentName: string;
  agentCompany: string;
  agentRole: string;
  onAgentIntentChange: (val: string) => void; 
  onUserIntentChange: (val: string) => void; 
  onDesiredOutcomeChange: (val: string) => void;
  onAgentNameChange: (val: string) => void;
  onAgentCompanyChange: (val: string) => void;
  onAgentRoleChange: (val: string) => void;
  onClose: () => void;
}) => {
  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      className="relative z-20 w-full md:max-w-2xl lg:max-w-5xl mx-0 md:mx-4 p-6 md:p-10 rounded-none md:rounded-[2rem] bg-[var(--aios-surface-shell)] backdrop-blur-2xl border-y md:border border-[var(--aios-border-subtle)] shadow-[0_32px_64px_-16px_rgba(0,0,0,0.65)]"
    >
      <div className="text-center mb-10">
        <div className="inline-flex items-center justify-center p-3 bg-emerald-500/15 border border-emerald-400/20 rounded-2xl mb-4">
          <Target className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
        </div>
        <h2 className="text-3xl font-bold text-slate-900 dark:text-slate-100 tracking-tight font-display">System Configuration</h2>
        <p className="text-slate-600 dark:text-slate-400 mt-1 text-sm">Define the identity and objectives for this session</p>
      </div>

      <div className="space-y-8 max-h-[56vh] overflow-y-auto pr-2">
        {/* Identity Section */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 mb-2">
            <User className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <label className="text-sm font-bold text-slate-900 dark:text-slate-100">Agent Identity</label>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <label className="text-xs font-medium text-slate-600 dark:text-slate-400 ml-1">Name</label>
              <input 
                type="text"
                value={agentName}
                onChange={(e) => onAgentNameChange(e.target.value)}
                placeholder="Agent Name"
                className="w-full p-3.5 bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-xl focus:outline-none focus:border-emerald-400 transition-all text-slate-900 dark:text-slate-100 placeholder:text-slate-500 text-sm"
              />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-medium text-slate-600 dark:text-slate-400 ml-1">Company</label>
              <div className="relative">
                <Briefcase className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                <input 
                  type="text"
                  value={agentCompany}
                  onChange={(e) => onAgentCompanyChange(e.target.value)}
                  placeholder="Company"
                  className="w-full p-3.5 pl-10 bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-xl focus:outline-none focus:border-emerald-400 transition-all text-slate-900 dark:text-slate-100 placeholder:text-slate-500 text-sm"
                />
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-xs font-medium text-slate-600 dark:text-slate-400 ml-1">Role</label>
              <div className="relative">
                <UserCheck className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                <input 
                  type="text"
                  value={agentRole}
                  onChange={(e) => onAgentRoleChange(e.target.value)}
                  placeholder="Role"
                  className="w-full p-3.5 pl-10 bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-xl focus:outline-none focus:border-emerald-400 transition-all text-slate-900 dark:text-slate-100 placeholder:text-slate-500 text-sm"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="h-px bg-slate-900/10 dark:bg-white/10" />

        {/* Intent Section */}
        <div className="space-y-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <label className="text-sm font-bold text-slate-900 dark:text-slate-100">Agent Intent</label>
            </div>
            <textarea 
              value={agentIntent}
              onChange={(e) => onAgentIntentChange(e.target.value)}
              placeholder="What is the agent's primary goal?"
              className="w-full h-20 md:h-24 p-4 bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-xl focus:outline-none focus:border-emerald-400 transition-all text-slate-900 dark:text-slate-100 placeholder:text-slate-500 resize-none text-sm"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <User className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <label className="text-sm font-bold text-slate-900 dark:text-slate-100">User Intent</label>
            </div>
            <textarea 
              value={userIntent}
              onChange={(e) => onUserIntentChange(e.target.value)}
              placeholder="What is the user trying to achieve?"
              className="w-full h-20 md:h-24 p-4 bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-xl focus:outline-none focus:border-emerald-400 transition-all text-slate-900 dark:text-slate-100 placeholder:text-slate-500 resize-none text-sm"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Flag className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <label className="text-sm font-bold text-slate-900 dark:text-slate-100">Desired Outcome</label>
            </div>
            <textarea 
              value={desiredOutcome}
              onChange={(e) => onDesiredOutcomeChange(e.target.value)}
              placeholder="What is the definition of success for this session?"
              className="w-full h-20 md:h-24 p-4 bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-xl focus:outline-none focus:border-emerald-400 transition-all text-slate-900 dark:text-slate-100 placeholder:text-slate-500 resize-none text-sm"
            />
          </div>
        </div>
      </div>

      <div className="mt-8 pt-6 border-t border-[var(--aios-border-subtle)] flex flex-col md:flex-row gap-3">
        <button 
          onClick={onClose}
          className="w-full md:flex-1 py-3.5 bg-slate-900/[0.06] dark:bg-white/[0.06] border border-[var(--aios-border-subtle)] text-slate-800 dark:text-slate-200 font-semibold rounded-xl hover:bg-slate-900/[0.1] dark:hover:bg-white/[0.11] transition-all order-2 md:order-1"
        >
          Cancel
        </button>
        <button 
          onClick={onClose}
          className="w-full md:flex-[2] py-3.5 bg-emerald-500 text-slate-950 font-bold rounded-xl hover:bg-emerald-400 transition-all order-1 md:order-2"
        >
          Apply Configuration
        </button>
      </div>
    </motion.div>
  );
};

// --- Components ---

const OrbitalVisualizer = ({ isSpeaking }: { isSpeaking: boolean }) => {
  const barCount = 36;
  const center = 72;
  const innerR = 48;

  return (
    <div className="relative flex items-center justify-center w-32 h-32 md:w-36 md:h-36 select-none">
      {/* Mathematically Centered Radial Visualizer Ring (Static when idle; animates only while AI is speaking) */}
      <svg
        viewBox="0 0 144 144"
        className="w-full h-full overflow-visible"
        aria-hidden="true"
      >
        <circle
          cx={center}
          cy={center}
          r={43}
          fill="none"
          stroke={isSpeaking ? "var(--aios-accent-border)" : "var(--aios-border-subtle)"}
          strokeWidth={1}
        />

        {Array.from({ length: barCount }).map((_, i) => {
          const angleDeg = (i * 360) / barCount;
          // Deterministic amplitude pattern so bars look organic without render jitter
          const peakLen = 9 + ((i * 7 + (i % 3) * 5) % 11);
          const idleLen = 4;

          return (
            <g key={i} transform={`rotate(${angleDeg} ${center} ${center})`}>
              {isSpeaking ? (
                <motion.line
                  x1={center}
                  y1={center - innerR}
                  x2={center}
                  y2={center - innerR - idleLen}
                  stroke="var(--aios-accent)"
                  strokeWidth={2}
                  strokeLinecap="round"
                  animate={{
                    y2: [
                      center - innerR - idleLen,
                      center - innerR - peakLen,
                      center - innerR - idleLen,
                    ],
                    opacity: [0.5, 1, 0.5],
                  }}
                  transition={{
                    duration: 0.55 + (i % 5) * 0.1,
                    repeat: Infinity,
                    ease: "easeInOut",
                    delay: (i % 6) * 0.06,
                  }}
                />
              ) : (
                <line
                  x1={center}
                  y1={center - innerR}
                  x2={center}
                  y2={center - innerR - idleLen}
                  stroke="var(--aios-text-muted)"
                  strokeWidth={1.5}
                  strokeLinecap="round"
                  opacity={0.32}
                />
              )}
            </g>
          );
        })}
      </svg>

      {/* Dead-Center AI OS Mark */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <div className="flex items-center gap-1">
          <span className="text-[var(--aios-text-secondary)] font-bold text-xs tracking-widest">
            AI
          </span>
          <div className="aios-accent-button px-1 py-0.5 rounded text-xs font-bold leading-none">
            O
          </div>
          <div className="aios-accent-button px-1 py-0.5 rounded text-xs font-bold leading-none">
            S
          </div>
        </div>
      </div>
    </div>
  );
};

const CrystalOverlay = ({ onClose }: { onClose: () => void }) => (
  <motion.div 
    initial={{ opacity: 0, scale: 0.95 }}
    animate={{ opacity: 1, scale: 1 }}
    exit={{ opacity: 0, scale: 0.95 }}
    className="relative z-20 w-full md:max-w-2xl lg:max-w-5xl mx-0 md:mx-4 p-6 md:p-10 rounded-none md:rounded-[2rem] aios-elevated-surface border-y md:border text-center"
  >
    <div className="mb-8 flex justify-center">
      <div className="w-16 h-1 rounded-full" style={{ backgroundColor: 'var(--aios-accent)' }} />
    </div>
    <h2 className="text-4xl font-bold text-[var(--aios-text-primary)] mb-6 tracking-tight font-display">Welcome to AI OS</h2>
    <p className="text-[var(--aios-text-secondary)] text-lg leading-relaxed mb-10 max-w-lg mx-auto">
      AI OS is an intent-driven application that is primarily voice-driven. 
      If you are unable to use your microphone, you can use this mode to display menu options, 
      helper overlays, and visual content.
    </p>
    <button 
      onClick={onClose}
      className="px-10 py-3.5 aios-accent-button font-bold rounded-xl transition-all hover:scale-[1.02] active:scale-[0.98]"
    >
      Get Started
    </button>
  </motion.div>
);

export default function App() {
  const [mode, setMode] = useState<AppMode>("voice");
  const prevModeRef = useRef<AppMode>(mode);
  useEffect(() => {
    if (prevModeRef.current === 'rally_stage' && mode !== 'rally_stage') {
      void notifyLeavingRallyStage();
    }
    prevModeRef.current = mode;
  }, [mode]);
  const [status, setStatus] = useState<SystemStatus>("connected");
  const [isPTTActive, setIsPTTActive] = useState(false);
  const [transcription, setTranscription] = useState("");
  const [messages, setMessages] = useState<Message[]>([
    { id: '1', role: 'agent', text: 'Welcome back. How can I help you today?', timestamp: new Date() }
  ]);
  const [chatInput, setChatInput] = useState("");
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Gemini Live Voice Client & turn tracking refs
  const liveClientRef = useRef<GeminiLiveVoiceClient | null>(null);
  const isPTTHeldRef = useRef(false);
  const pendingUserTranscriptRef = useRef("");
  const pendingAgentTranscriptRef = useRef("");
  const userTurnCommittedRef = useRef(false);
  const clearTranscriptTimerRef = useRef<number | null>(null);

  // Voice State
  const [voice, setVoice] = useState('Kore');

  // DISC Profile State
  const [discProfile, setDiscProfile] = useState<DISCProfile>({
    dominance: 5,
    influence: 7,
    steadiness: 6,
    conscientiousness: 8
  });

  // Intent State
  const [agentIntent, setAgentIntent] = useState("Be a proactive assistant that anticipates needs and provides concise, helpful responses.");
  const [userIntent, setUserIntent] = useState("Organize my digital life, manage my schedule, and help me stay focused on my core goals.");
  const [desiredOutcome, setDesiredOutcome] = useState("A successful interaction where the user's needs are met efficiently and the agent provides proactive value.");
  const [agentName, setAgentName] = useState("AI OS");
  const [agentCompany, setAgentCompany] = useState("Proximity Capital");
  const [agentRole, setAgentRole] = useState("Proactive Executive Assistant");
  const [stateName, setStateName] = useState("");
  const [userName, setUserName] = useState("Jason");

  // Governed Product Marketplace & Entitlements State
  const [governance, setGovernance] = useState<GovernanceSnapshot | null>(null);
  const [memoryWatchdog, setMemoryWatchdog] = useState<MemoryWatchdogSnapshot | null>(null);
  const [marketplaceTab, setMarketplaceTab] = useState<MarketplaceTab>("overview");
  const [previewProductId, setPreviewProductId] = useState<ProductTierId | null>(null);

  // AI OS UI Shell Runtime State (Theme Tokens, Left Admin Drawer, Right User Drawer, Canvas Windows & Style Sheet Controls)
  const [themeConfig, setThemeConfig] = useState<DesignThemeConfig>(() => loadSavedDesignTheme());
  const [styleControls, setStyleControls] = useState<UIStyleSheetControls>(() => {
    try {
      const saved = window.localStorage.getItem(STYLE_CONTROLS_STORAGE_KEY);
      if (saved) {
        return { ...DEFAULT_STYLE_SHEET_CONTROLS, ...(JSON.parse(saved) as Partial<UIStyleSheetControls>) };
      }
    } catch {
      // Fall back to default shell style controls
    }
    return DEFAULT_STYLE_SHEET_CONTROLS;
  });
  const [shellViewportMode, setShellViewportMode] = useState<UIViewportMode>("Desktop");
  const [isAdminDrawerOpen, setIsAdminDrawerOpen] = useState(false);
  const [isUserDrawerOpen, setIsUserDrawerOpen] = useState(false);
  const [activeNotification, setActiveNotification] = useState<DeveloperUIActionManifest | null>(null);
  const [activeCanvasApp, setActiveCanvasApp] = useState<DeveloperUIActionManifest | null>(null);
  const [devLabInitialView, setDevLabInitialView] = useState<DevLabWorkspaceView>("projects");
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    sourceLabel: string;
    onPrimary: () => void;
  } | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STYLE_CONTROLS_STORAGE_KEY, JSON.stringify(styleControls));
    } catch {
      // Ignore storage quota errors
    }
  }, [styleControls]);

  useEffect(() => {
    saveDesignTheme(themeConfig);
    applyThemeTokensToDocument(themeConfig, styleControls, shellViewportMode);
  }, [themeConfig, styleControls, shellViewportMode]);

  const handleToggleLightDark = useCallback(() => {
    setThemeConfig((prev) => toggleColorSchemePreservingAccent(prev));
  }, []);

  const dispatchDeveloperUIAction = useCallback((manifest: DeveloperUIActionManifest) => {
    if (manifest.uiClass === "Menus") {
      if (manifest.target === "Left Side") {
        setIsUserDrawerOpen(false);
        setIsAdminDrawerOpen(true);
      } else {
        setIsAdminDrawerOpen(false);
        setIsUserDrawerOpen(true);
      }
      return;
    }

    if (manifest.uiClass === "Notifications") {
      setIsAdminDrawerOpen(false);
      setIsUserDrawerOpen(false);
      setActiveNotification(manifest);
      return;
    }

    // Class === "App": open full-screen in the Canvas
    setIsAdminDrawerOpen(false);
    setIsUserDrawerOpen(false);
    setMode("voice");
    setActiveCanvasApp(manifest);
  }, []);

  const refreshGovernance = useCallback(async () => {
    try {
      const snap = await fetchGovernanceState();
      setGovernance(snap);
    } catch (err) {
      console.error("Failed to fetch governance state:", err);
    }
  }, []);

  const refreshMemoryWatchdog = useCallback(async () => {
    try {
      const snap = await fetchMemoryWatchdogState();
      setMemoryWatchdog(snap);
    } catch (err) {
      console.error("Failed to fetch memory & watchdog state:", err);
    }
  }, []);

  useEffect(() => {
    void refreshGovernance();
    void refreshMemoryWatchdog();
    const interval = window.setInterval(() => {
      void refreshGovernance();
      void refreshMemoryWatchdog();
    }, 60000);
    return () => window.clearInterval(interval);
  }, [refreshGovernance, refreshMemoryWatchdog]);

  const handleAssistantUIAction = useCallback((action: AssistantUIAction) => {
    if (action.type === "open_marketplace") {
      setMarketplaceTab("products");
      setMode("marketplace");
    } else if (action.type === "open_velocity") {
      setMarketplaceTab("overview");
      setMode("marketplace");
    } else if (action.type === "open_developer") {
      setMarketplaceTab("developer");
      setMode("marketplace");
    } else if (action.type === "open_preview" && action.productId) {
      setPreviewProductId(action.productId);
    } else if (action.type === "open_trial_consent" && action.productId) {
      setPreviewProductId(action.productId);
    } else if (action.type === "open_voice_settings") {
      setMode("voice_settings");
    } else if (action.type === "open_disc_settings") {
      setMode("disc_settings");
    } else if (action.type === "open_system_config") {
      setMode("intent_settings");
    } else if (action.type === "open_workspace_apps") {
      setMode("apps");
    }
  }, []);

  const systemInstruction = useMemo(
    () => `You are ${agentName}, representing ${agentCompany} in your role as ${agentRole}. You are a helpful, concise, and intent-driven voice assistant. Keep responses brief and conversational.

AGENT IDENTITY: Name: ${agentName}, Company: ${agentCompany}, Role: ${agentRole}
USER NAME: ${userName}
AGENT INTENT: ${agentIntent}
USER INTENT: ${userIntent}
DESIRED OUTCOME: ${desiredOutcome}
DISC PROFILE: D:${discProfile.dominance}, I:${discProfile.influence}, S:${discProfile.steadiness}, C:${discProfile.conscientiousness}

If the user wants to change your voice, say exactly: 'OK, let me display the voice options for you.'
If the user wants to adjust your DISC profile, say exactly: 'OK, let me display the DISC profile settings for you.'
If the user wants to change or adjust intents, outcomes, or your identity (name, company, role), say exactly: 'OK, let me display the system configuration for you.'
If the user wants to open Google Workspace or their apps, say exactly: 'OK, let me display Google Workspace for you.'`,
    [agentName, agentCompany, agentRole, userName, agentIntent, userIntent, desiredOutcome, discProfile]
  );

  const handleAgentIntentPhrases = useCallback((agentText: string) => {
    const normalized = agentText.toLowerCase();
    if (normalized.includes("display the voice options")) {
      window.setTimeout(() => setMode('voice_settings'), 800);
    } else if (normalized.includes("display the disc profile settings")) {
      window.setTimeout(() => setMode('disc_settings'), 800);
    } else if (normalized.includes("display the system configuration")) {
      window.setTimeout(() => setMode('intent_settings'), 800);
    } else if (normalized.includes("display google workspace")) {
      window.setTimeout(() => setMode('apps'), 800);
    }
  }, []);

  useEffect(() => {
    if (chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, mode]);

  useEffect(() => {
    const commitUserTranscript = () => {
      const userText = pendingUserTranscriptRef.current.trim();
      if (userText && !userTurnCommittedRef.current) {
        userTurnCommittedRef.current = true;
        setMessages((prev) => [
          ...prev,
          {
            id: `${Date.now()}-user`,
            role: 'user',
            text: userText,
            timestamp: new Date(),
          },
        ]);
      }
    };

    const client = new GeminiLiveVoiceClient({
      onInputTranscript: (chunk) => {
        if (clearTranscriptTimerRef.current) {
          window.clearTimeout(clearTranscriptTimerRef.current);
          clearTranscriptTimerRef.current = null;
        }
        pendingUserTranscriptRef.current += chunk;
        setTranscription(pendingUserTranscriptRef.current.trim());
      },
      onOutputTranscript: (chunk) => {
        if (clearTranscriptTimerRef.current) {
          window.clearTimeout(clearTranscriptTimerRef.current);
          clearTranscriptTimerRef.current = null;
        }
        commitUserTranscript();
        pendingAgentTranscriptRef.current += chunk;
        setTranscription(pendingAgentTranscriptRef.current.trim());
      },
      onSpeakingChange: (speaking) => {
        if (speaking) {
          commitUserTranscript();
          setStatus("speaking");
        } else if (!isPTTHeldRef.current) {
          setStatus((prev) => (prev === "speaking" || prev === "processing" ? "connected" : prev));
          clearTranscriptTimerRef.current = window.setTimeout(() => {
            if (!isPTTHeldRef.current) {
              setTranscription("");
            }
          }, 1200);
        }
      },
      onTurnComplete: () => {
        commitUserTranscript();
        const agentText = pendingAgentTranscriptRef.current.trim();
        if (agentText) {
          setMessages((prev) => [
            ...prev,
            {
              id: `${Date.now()}-agent`,
              role: 'agent',
              text: agentText,
              timestamp: new Date(),
            },
          ]);
          handleAgentIntentPhrases(agentText);
        }
        pendingUserTranscriptRef.current = "";
        pendingAgentTranscriptRef.current = "";
        userTurnCommittedRef.current = false;
      },
      onGovernanceUpdate: (nextGovernance, uiAction) => {
        setGovernance(nextGovernance);
        if (uiAction) {
          handleAssistantUIAction(uiAction);
        }
      },
      onInterrupted: () => {
        pendingAgentTranscriptRef.current = "";
        if (!isPTTHeldRef.current) {
          setStatus("connected");
        }
      },
      onError: (message) => {
        console.error('Gemini Live error:', message);
        isPTTHeldRef.current = false;
        setIsPTTActive(false);
        setStatus("error");
        setTranscription(message);
        window.setTimeout(() => {
          setStatus((prev) => (prev === "error" ? "connected" : prev));
          setTranscription((prev) => (prev === message ? "" : prev));
        }, 4000);
      },
      onClose: () => {
        if (!isPTTHeldRef.current) {
          setStatus((prev) => (prev === "listening" || prev === "processing" ? "connected" : prev));
        }
      },
    });

    liveClientRef.current = client;

    return () => {
      if (clearTranscriptTimerRef.current) {
        window.clearTimeout(clearTranscriptTimerRef.current);
      }
      client.dispose();
      liveClientRef.current = null;
    };
  }, [handleAgentIntentPhrases, handleAssistantUIAction]);

  // Push updated identity/intent/DISC context to any active Gemini Live session
  useEffect(() => {
    liveClientRef.current?.updateContext(systemInstruction);
  }, [systemInstruction]);

  const speakText = async (text: string, overrideVoice?: string) => {
    try {
      const client = liveClientRef.current;
      if (!client) return;
      const wavBase64 = await requestGeminiTTS(text, overrideVoice || voice);
      await client.playWavBase64(wavBase64);
    } catch (err) {
      console.error('TTS error:', err);
      const errMsg = err instanceof Error ? err.message : 'Unable to play Gemini voice.';
      setStatus("error");
      setTranscription(errMsg);
      window.setTimeout(() => {
        setStatus("connected");
        setTranscription((prev) => (prev === errMsg ? "" : prev));
      }, 3500);
    }
  };

  const handleVoiceSelect = async (newVoice: string) => {
    setVoice(newVoice);
    setMode('voice');
    // Reconnect Live session on next PTT turn with the newly selected voice
    liveClientRef.current?.disconnectSocket();
    void liveClientRef.current?.unlockAudio();

    const confirmationText = `Voice changed to ${newVoice}. How does this sound?`;
    setMessages(prev => [...prev, {
      id: Date.now().toString(),
      role: 'agent',
      text: confirmationText,
      timestamp: new Date()
    }]);
    setTranscription(confirmationText);
    await speakText(confirmationText, newVoice);
  };

  const handleDISCChange = (key: keyof DISCProfile, value: number) => {
    setDiscProfile(prev => ({ ...prev, [key]: value }));
  };

  const handlePTTDown = async () => {
    const client = liveClientRef.current;
    if (!client || isPTTHeldRef.current) return;

    if (clearTranscriptTimerRef.current) {
      window.clearTimeout(clearTranscriptTimerRef.current);
      clearTranscriptTimerRef.current = null;
    }

    isPTTHeldRef.current = true;
    pendingUserTranscriptRef.current = "";
    pendingAgentTranscriptRef.current = "";
    userTurnCommittedRef.current = false;

    setIsPTTActive(true);
    setStatus("listening");
    setTranscription("Listening...");

    try {
      await client.startPushToTalk(voice, systemInstruction);
      if (!isPTTHeldRef.current) {
        client.stopPushToTalk();
      }
    } catch (err) {
      console.error('Gemini Live PTT error:', err);
      isPTTHeldRef.current = false;
      setIsPTTActive(false);
      const errMsg = err instanceof Error ? err.message : 'Microphone or Gemini Live connection failed.';
      setStatus("error");
      setTranscription(errMsg);
      window.setTimeout(() => {
        setStatus("connected");
        setTranscription((prev) => (prev === errMsg ? "" : prev));
      }, 4000);
    }
  };

  const handlePTTUp = () => {
    if (!isPTTHeldRef.current) return;

    isPTTHeldRef.current = false;
    setIsPTTActive(false);
    liveClientRef.current?.stopPushToTalk();

    setStatus((prev) => (prev === "listening" ? "processing" : prev));
    setTranscription((prev) => (prev === "Listening..." ? "Thinking..." : prev));
  };

  useEffect(() => {
    const onWindowPointerUp = () => {
      if (isPTTHeldRef.current) {
        handlePTTUp();
      }
    };
    window.addEventListener("pointerup", onWindowPointerUp);
    window.addEventListener("pointercancel", onWindowPointerUp);
    return () => {
      window.removeEventListener("pointerup", onWindowPointerUp);
      window.removeEventListener("pointercancel", onWindowPointerUp);
    };
  }, []);

  const handleChatSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;

    void liveClientRef.current?.unlockAudio();
    const userText = chatInput.trim();
    setChatInput("");

    const historySnapshot = messages.slice(-10).map((m) => ({
      role: m.role,
      text: m.text,
    }));

    const newMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      text: userText,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, newMessage]);
    setStatus("processing");

    try {
      const chatRes = await requestGeminiChat(userText, historySnapshot, systemInstruction);
      const agentText = chatRes.text;

      if (chatRes.governance) {
        setGovernance(chatRes.governance);
      }
      for (const action of chatRes.uiActions) {
        handleAssistantUIAction(action);
      }

      setMessages(prev => [...prev, {
        id: (Date.now() + 1).toString(),
        role: 'agent',
        text: agentText,
        timestamp: new Date()
      }]);

      handleAgentIntentPhrases(agentText);

      // Speak the chat reply with Gemini 3.8 TTS
      await speakText(agentText);
    } catch (err) {
      console.error('Gemini API error:', err);
      const errMsg = err instanceof Error ? err.message : 'Unable to reach Gemini right now.';
      setMessages(prev => [...prev, {
        id: (Date.now() + 1).toString(),
        role: 'agent',
        text: errMsg,
        timestamp: new Date()
      }]);
      setStatus("error");
      window.setTimeout(() => setStatus("connected"), 3000);
    }
  };

  const previewProduct =
    governance && previewProductId
      ? governance.catalog.find((p) => p.id === previewProductId) || null
      : null;

  const statusIndicatorColor =
    status === 'error'
      ? 'bg-red-400 shadow-[0_0_8px_rgba(248,113,113,0.75)]'
      : status === 'offline'
        ? 'bg-slate-500'
        : status === 'processing'
          ? 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.75)]'
          : 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.75)]';

  return (
    <div
      className="fixed inset-0 font-sans overflow-hidden transition-colors duration-200"
      style={{
        backgroundColor: "var(--aios-canvas-bg)",
        color: "var(--aios-text-primary)",
      }}
    >
      {/* Subtle Active Motion Desktop Background (Token-Driven Light & Dark) */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div
          className="absolute inset-0 transition-opacity duration-300"
          style={{
            background:
              themeConfig.mode === "light"
                ? `radial-gradient(ellipse 80% 70% at 50% 45%, rgba(255,255,255,0.65) 0%, var(--aios-canvas-bg) 58%, rgba(203,213,225,0.45) 100%)`
                : `radial-gradient(ellipse 80% 70% at 50% 45%, rgba(255,255,255,0.04) 0%, var(--aios-canvas-bg) 56%, #050912 100%)`,
          }}
        />
        <div
          className="ambient-drift-a absolute -top-[22%] -left-[12%] w-[64vw] h-[64vw] max-w-[820px] max-h-[820px] rounded-full blur-[120px]"
          style={{
            background: `radial-gradient(circle, var(--aios-ambient-a) 0%, transparent 72%)`,
          }}
        />
        <div
          className="ambient-drift-b absolute -bottom-[26%] -right-[10%] w-[62vw] h-[62vw] max-w-[780px] max-h-[780px] rounded-full blur-[130px]"
          style={{
            background: `radial-gradient(circle, var(--aios-ambient-b) 0%, transparent 72%)`,
          }}
        />
        <div
          className="ambient-drift-c absolute top-[22%] left-[32%] w-[46vw] h-[46vw] max-w-[600px] max-h-[600px] rounded-full blur-[110px]"
          style={{
            background: `radial-gradient(circle, var(--aios-ambient-c) 0%, transparent 72%)`,
          }}
        />
        <div
          className="absolute inset-0 opacity-45 dark:opacity-35"
          style={{
            backgroundImage:
              'linear-gradient(var(--aios-canvas-grid) 1px, transparent 1px), linear-gradient(90deg, var(--aios-canvas-grid) 1px, transparent 1px)',
            backgroundSize: '48px 48px',
            maskImage: 'radial-gradient(ellipse 75% 70% at 50% 48%, black 35%, transparent 100%)',
          }}
        />
      </div>

      {/* Product & Velocity Summary Header Bar (Top Left — opaque glass, hidden inside full-screen overlays) */}
      {governance && !activeCanvasApp && mode !== 'marketplace' && mode !== 'workspace_detail' && mode !== 'developer_lab' && mode !== 'memory' && mode !== 'watchdog' && mode !== 'design_settings' && mode !== 'rally_stage' && (
        <div className="absolute top-4 sm:top-6 left-4 sm:left-6 z-40 max-w-[calc(100vw-2rem)] sm:max-w-md">
          <div
            className="aios-elevated-surface border px-4 py-2.5 flex items-center justify-between gap-4"
            style={{ borderRadius: "var(--aios-shell-radius-lg)" }}
          >
            <div className="min-w-0">
              <div className="text-xs font-bold text-[var(--aios-text-primary)] truncate">
                {governance.currentProduct.name}
                {governance.activeTrial ? " · 24h Boost" : ""}
              </div>
              <div className="text-[11px] text-[var(--aios-text-muted)] font-mono tabular-nums truncate mt-0.5">
                {governance.velocity.currentActiveAgents}/{governance.velocity.maxAgents} agents ·{" "}
                Stage {governance.velocity.executionStage.stageIndex}/4 ·{" "}
                {governance.velocity.planningReadinessPct}% ready
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setMarketplaceTab("overview");
                setMode("marketplace");
              }}
              className="px-3 py-1.5 text-xs font-semibold aios-accent-button transition-colors whitespace-nowrap shrink-0"
              style={{ borderRadius: "var(--aios-shell-radius-sm)" }}
            >
              Marketplace
            </button>
          </div>

          {governance.pendingTrialOffer && (
            <button
              type="button"
              onClick={() => setPreviewProductId(governance.pendingTrialOffer!.productId)}
              className="mt-2 w-full text-left aios-elevated-surface border px-3.5 py-2 text-xs transition-colors"
              style={{
                borderColor: "var(--aios-accent-border)",
                borderRadius: "var(--aios-shell-radius-md)",
              }}
            >
              <span className="font-semibold" style={{ color: "var(--aios-accent)" }}>
                24h Boost awaiting consent:
              </span>{" "}
              <span className="text-[var(--aios-text-secondary)]">
                {governance.pendingTrialOffer.productName} · Tap to review & approve
              </span>
            </button>
          )}
        </div>
      )}

      {/* Desktop Icons (Developer, Apps, Memory, Watchdog, Design — 1st-class shortcuts with Left Click launch & Right Click Hover Context Menu) */}
      {mode === 'voice' && !activeCanvasApp && (
        <div
          aria-label="Desktop Shortcuts"
          className="absolute top-28 sm:top-32 left-4 sm:left-6 z-30 grid grid-cols-2 gap-x-3.5 gap-y-4"
        >
          <button
            type="button"
            onClick={() => {
              setDevLabInitialView("projects");
              setMode('developer_lab');
            }}
            onContextMenu={(e) => {
              e.preventDefault();
              setContextMenu({
                x: e.clientX,
                y: e.clientY,
                sourceLabel: "Developer Lab",
                onPrimary: () => {
                  setDevLabInitialView("projects");
                  setMode('developer_lab');
                },
              });
            }}
            title="Left click to open Developer Lab · Right click for UI Actions"
            className="group flex flex-col items-center gap-1.5 w-20 focus:outline-none"
          >
            <div
              className="w-14 h-14 sm:w-16 sm:h-16 aios-elevated-surface border group-hover:-translate-y-0.5 group-active:scale-95 transition-all flex items-center justify-center"
              style={{ borderRadius: "var(--aios-shell-radius-lg)" }}
            >
              <Terminal className="w-6 h-6 sm:w-7 sm:h-7 text-emerald-600 dark:text-emerald-400 transition-colors" />
            </div>
            <span className="text-[11px] font-semibold text-[var(--aios-text-primary)] tracking-tight">
              Developer
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMode('apps')}
            onContextMenu={(e) => {
              e.preventDefault();
              setContextMenu({
                x: e.clientX,
                y: e.clientY,
                sourceLabel: "Workspace Apps",
                onPrimary: () => setMode('apps'),
              });
            }}
            title="Left click to open Apps · Right click for UI Actions"
            className="group flex flex-col items-center gap-1.5 w-20 focus:outline-none"
          >
            <div
              className="w-14 h-14 sm:w-16 sm:h-16 aios-elevated-surface border group-hover:-translate-y-0.5 group-active:scale-95 transition-all flex items-center justify-center"
              style={{ borderRadius: "var(--aios-shell-radius-lg)" }}
            >
              <Grid className="w-6 h-6 sm:w-7 sm:h-7 text-sky-600 dark:text-sky-300 transition-colors" />
            </div>
            <span className="text-[11px] font-semibold text-[var(--aios-text-primary)] tracking-tight">
              Apps
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (!memoryWatchdog) void refreshMemoryWatchdog();
              setMode('memory');
            }}
            onContextMenu={(e) => {
              e.preventDefault();
              setContextMenu({
                x: e.clientX,
                y: e.clientY,
                sourceLabel: "Centralized D1 Memory",
                onPrimary: () => {
                  if (!memoryWatchdog) void refreshMemoryWatchdog();
                  setMode('memory');
                },
              });
            }}
            title="Left click to open Centralized D1 Memory · Right click for UI Actions"
            className="group flex flex-col items-center gap-1.5 w-20 focus:outline-none"
          >
            <div
              className="relative w-14 h-14 sm:w-16 sm:h-16 aios-elevated-surface border group-hover:-translate-y-0.5 group-active:scale-95 transition-all flex items-center justify-center"
              style={{ borderRadius: "var(--aios-shell-radius-lg)" }}
            >
              <Database className="w-6 h-6 sm:w-7 sm:h-7 text-cyan-600 dark:text-cyan-300 transition-colors" />
              {memoryWatchdog && memoryWatchdog.amendments.filter((a) => a.status === "pending").length > 0 && (
                <span
                  aria-label="Pending amendments"
                  className="absolute top-2 right-2 w-2 h-2 rounded-full bg-amber-500"
                />
              )}
            </div>
            <span className="text-[11px] font-semibold text-[var(--aios-text-primary)] tracking-tight">
              Memory
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (!memoryWatchdog) void refreshMemoryWatchdog();
              setMode('watchdog');
            }}
            onContextMenu={(e) => {
              e.preventDefault();
              setContextMenu({
                x: e.clientX,
                y: e.clientY,
                sourceLabel: "Watchdog Governance",
                onPrimary: () => {
                  if (!memoryWatchdog) void refreshMemoryWatchdog();
                  setMode('watchdog');
                },
              });
            }}
            title="Left click to open Watchdog Governance · Right click for UI Actions"
            className="group flex flex-col items-center gap-1.5 w-20 focus:outline-none"
          >
            <div
              className="relative w-14 h-14 sm:w-16 sm:h-16 aios-elevated-surface border group-hover:-translate-y-0.5 group-active:scale-95 transition-all flex items-center justify-center"
              style={{ borderRadius: "var(--aios-shell-radius-lg)" }}
            >
              {memoryWatchdog?.watchdog.mode === "observe" ? (
                <ShieldAlert className="w-6 h-6 sm:w-7 sm:h-7 text-amber-600 dark:text-amber-300 transition-colors" />
              ) : (
                <ShieldCheck className="w-6 h-6 sm:w-7 sm:h-7 text-emerald-600 dark:text-emerald-400 transition-colors" />
              )}
              {memoryWatchdog && memoryWatchdog.watchdog.approvalRequests.filter((a) => a.status === "pending").length > 0 && (
                <span
                  aria-label="Pending approvals"
                  className="absolute top-2 right-2 w-2 h-2 rounded-full bg-amber-500"
                />
              )}
            </div>
            <span className="text-[11px] font-semibold text-[var(--aios-text-primary)] tracking-tight">
              Watchdog
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMode('design_settings')}
            onContextMenu={(e) => {
              e.preventDefault();
              setContextMenu({
                x: e.clientX,
                y: e.clientY,
                sourceLabel: "Design Settings & Tokens",
                onPrimary: () => setMode('design_settings'),
              });
            }}
            title="Left click to open Design Settings & Theme Studio"
            className="group flex flex-col items-center gap-1.5 w-20 focus:outline-none"
          >
            <div
              className="w-14 h-14 sm:w-16 sm:h-16 aios-elevated-surface border group-hover:-translate-y-0.5 group-active:scale-95 transition-all flex items-center justify-center"
              style={{ borderRadius: "var(--aios-shell-radius-lg)" }}
            >
              <Palette className="w-6 h-6 sm:w-7 sm:h-7 transition-colors" style={{ color: "var(--aios-accent)" }} />
            </div>
            <span className="text-[11px] font-semibold text-[var(--aios-text-primary)] tracking-tight">
              Design
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMode('rally_stage')}
            onContextMenu={(e) => {
              e.preventDefault();
              setContextMenu({
                x: e.clientX,
                y: e.clientY,
                sourceLabel: "Rally Stage Runbook",
                onPrimary: () => setMode('rally_stage'),
              });
            }}
            title="Left click to open Rally Stage gated runbook"
            className="group flex flex-col items-center gap-1.5 w-20 focus:outline-none"
          >
            <div
              className="w-14 h-14 sm:w-16 sm:h-16 aios-elevated-surface border group-hover:-translate-y-0.5 group-active:scale-95 transition-all flex items-center justify-center"
              style={{ borderRadius: "var(--aios-shell-radius-lg)" }}
            >
              <Flag className="w-6 h-6 sm:w-7 sm:h-7 text-amber-500 dark:text-amber-400 transition-colors" />
            </div>
            <span className="text-[11px] font-semibold text-[var(--aios-text-primary)] tracking-tight">
              Rally Stage
            </span>
          </button>
        </div>
      )}

      {/* Main Content Area */}
      <main className="relative h-full flex flex-col items-center justify-center pb-24">
        <AnimatePresence mode="wait">
          {mode === 'voice' && (
            <motion.div 
              key="voice"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex flex-col items-center justify-center"
            >
              <OrbitalVisualizer isSpeaking={status === 'speaking'} />
              
              {/* Transcription Display */}
              <div className="absolute bottom-36 w-full max-w-xl px-6 text-center">
                <AnimatePresence>
                  {transcription && (
                    <motion.p 
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      className="text-xl font-medium"
                      style={{ color: "var(--aios-accent)" }}
                    >
                      {transcription}
                    </motion.p>
                  )}
                </AnimatePresence>
              </div>
            </motion.div>
          )}

          {mode === 'chat' && (
            <motion.div 
              key="chat"
              initial={{ opacity: 0, x: 100 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -100 }}
              className="absolute inset-0 flex flex-col aios-shell-surface"
            >
              <div className="flex-1 overflow-y-auto p-6 space-y-5 pt-24 pb-32 max-w-4xl w-full mx-auto">
                {messages.map((msg) => (
                  <div 
                    key={msg.id} 
                    className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[82%] p-4 rounded-2xl ${
                        msg.role === 'user'
                          ? 'aios-accent-button font-medium rounded-tr-none'
                          : 'aios-elevated-surface rounded-tl-none border'
                      }`}
                    >
                      <p className="text-sm md:text-base leading-relaxed">{msg.text}</p>
                      <span
                        className={`text-[10px] mt-2 block tabular-nums ${
                          msg.role === 'user' ? 'opacity-75' : 'text-[var(--aios-text-muted)]'
                        }`}
                      >
                        {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  </div>
                ))}
                <div ref={chatEndRef} />
              </div>
            </motion.div>
          )}

          {mode === 'visual' && (
            <motion.div 
              key="visual"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 flex items-center justify-center bg-black/25 backdrop-blur-sm"
            >
              <CrystalOverlay onClose={() => setMode('voice')} />
            </motion.div>
          )}

          {mode === 'marketplace' && governance && (
            <div key="marketplace">
              <MarketplaceHubOverlay
                snapshot={governance}
                initialTab={marketplaceTab}
                onClose={() => setMode('voice')}
                onStateChange={(next) => setGovernance(next)}
                onOpenPreview={(prod) => setPreviewProductId(prod.id)}
                onNotice={(noticeText) => {
                  setMessages((prev) => [
                    ...prev,
                    {
                      id: `${Date.now()}-gov`,
                      role: 'agent',
                      text: noticeText,
                      timestamp: new Date(),
                    },
                  ]);
                }}
              />
            </div>
          )}

          {mode === 'developer_lab' && (
            <div key="developer_lab">
              <DeveloperLabOverlay
                onClose={() => setMode('voice')}
                initialView={devLabInitialView}
                styleControls={styleControls}
                onStyleControlsChange={setStyleControls}
                onDispatchUIAction={dispatchDeveloperUIAction}
              />
            </div>
          )}

          {mode === 'memory' && (
            <div key="memory">
              {memoryWatchdog ? (
                <CentralizedMemoryOverlay
                  snapshot={memoryWatchdog}
                  onSnapshotChange={(next) => setMemoryWatchdog(next)}
                  onOpenWatchdog={() => setMode('watchdog')}
                  onClose={() => setMode('voice')}
                />
              ) : (
                <div className="fixed inset-0 z-40 pb-24 aios-shell-surface flex items-center justify-center">
                  <div className="text-sm text-[var(--aios-text-secondary)]">Loading Centralized D1 Memory...</div>
                </div>
              )}
            </div>
          )}

          {mode === 'watchdog' && (
            <div key="watchdog">
              {memoryWatchdog ? (
                <WatchdogCommandOverlay
                  snapshot={memoryWatchdog}
                  onSnapshotChange={(next) => setMemoryWatchdog(next)}
                  onOpenMemory={() => setMode('memory')}
                  onClose={() => setMode('voice')}
                />
              ) : (
                <div className="fixed inset-0 z-40 pb-24 aios-shell-surface flex items-center justify-center">
                  <div className="text-sm text-[var(--aios-text-secondary)]">Loading Watchdog Command Center...</div>
                </div>
              )}
            </div>
          )}

          {mode === 'design_settings' && (
            <div key="design_settings">
              <DesignSettingsOverlay
                themeConfig={themeConfig}
                styleControls={styleControls}
                viewportMode={shellViewportMode}
                onThemeChange={setThemeConfig}
                onStyleControlsChange={setStyleControls}
                onViewportModeChange={setShellViewportMode}
                onOpenShellSpec={() => {
                  setDevLabInitialView("spec");
                  setMode("developer_lab");
                }}
                onClose={() => setMode('voice')}
              />
            </div>
          )}

          {mode === 'rally_stage' && (
            <div key="rally_stage">
              <RallyStageOverlay
                colorScheme={themeConfig.mode}
                operatorName={userName}
                styleControls={styleControls}
                onClose={() => setMode('voice')}
              />
            </div>
          )}

          {mode === 'apps' && (
            <motion.div 
              key="apps"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 flex items-center justify-center bg-black/35 backdrop-blur-sm"
              onClick={() => setMode('voice')}
            >
              <div onClick={e => e.stopPropagation()} className="w-full flex justify-center">
                <WorkspaceAppsOverlay 
                  onClose={() => setMode('voice')} 
                  onSelectApp={(appName) => {
                    setStateName(appName);
                    setMode('workspace_detail');
                  }}
                />
              </div>
            </motion.div>
          )}

          {mode === 'workspace_detail' && (
            <WorkspaceDetailOverlay 
              stateName={stateName}
              userName={userName}
              onClose={() => setMode('apps')}
              onOpenIdentity={() => setMode('intent_settings')}
              onOpenIntent={() => setMode('intent_settings')}
              onOpenActions={() => setMode('intent_settings')}
              onOpenOutcome={() => setMode('intent_settings')}
            />
          )}

          {mode === 'voice_settings' && (
            <motion.div 
              key="voice_settings"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 flex items-center justify-center bg-black/35 backdrop-blur-sm"
              onClick={() => setMode('voice')}
            >
              <div onClick={e => e.stopPropagation()} className="w-full flex justify-center">
                <VoiceSettingsOverlay 
                  currentVoice={voice} 
                  onSelect={handleVoiceSelect} 
                  onClose={() => setMode('voice')} 
                />
              </div>
            </motion.div>
          )}

          {mode === 'disc_settings' && (
            <motion.div 
              key="disc_settings"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 flex items-center justify-center bg-black/35 backdrop-blur-sm"
              onClick={() => setMode('voice')}
            >
              <div onClick={e => e.stopPropagation()} className="w-full flex justify-center">
                <DISCSettingsOverlay 
                  profile={discProfile} 
                  onChange={handleDISCChange} 
                  onClose={() => setMode('voice')} 
                />
              </div>
            </motion.div>
          )}

          {mode === 'intent_settings' && (
            <motion.div 
              key="intent_settings"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 flex items-center justify-center bg-black/35 backdrop-blur-sm"
              onClick={() => setMode('voice')}
            >
              <div onClick={e => e.stopPropagation()} className="w-full flex justify-center">
                <IntentSettingsOverlay 
                  agentIntent={agentIntent}
                  userIntent={userIntent}
                  desiredOutcome={desiredOutcome}
                  agentName={agentName}
                  agentCompany={agentCompany}
                  agentRole={agentRole}
                  onAgentIntentChange={setAgentIntent}
                  onUserIntentChange={setUserIntent}
                  onDesiredOutcomeChange={setDesiredOutcome}
                  onAgentNameChange={setAgentName}
                  onAgentCompanyChange={setAgentCompany}
                  onAgentRoleChange={setAgentRole}
                  onClose={() => setMode('voice')} 
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Full-Screen Developer Canvas App (Class: App, Target: Center) */}
      <AnimatePresence>
        {activeCanvasApp && (
          <div key="canvas_app">
            <FullScreenAppCanvas
              manifest={activeCanvasApp}
              styleControls={styleControls}
              viewportMode={shellViewportMode}
              onInspectSpec={() => {
                setActiveCanvasApp(null);
                setDevLabInitialView("spec");
                setMode("developer_lab");
              }}
              onTriggerNotification={(notif) => setActiveNotification(notif)}
              onClose={() => setActiveCanvasApp(null)}
            />
          </div>
        )}
      </AnimatePresence>

      {/* Left-Side Admin Overlay Drawer (Triggered by bottom-left Settings Gear) */}
      <AnimatePresence>
        {isAdminDrawerOpen && (
          <div key="admin_left_drawer">
            <AdminLeftDrawer
              colorScheme={themeConfig.mode}
              styleControls={styleControls}
              viewportMode={shellViewportMode}
              onToggleColorScheme={handleToggleLightDark}
              onStyleControlsChange={setStyleControls}
              onViewportModeChange={setShellViewportMode}
              onOpenDesignSettings={() => {
                setActiveCanvasApp(null);
                setMode("design_settings");
              }}
              onOpenRallyStage={() => {
                setActiveCanvasApp(null);
                setMode("rally_stage");
              }}
              onOpenShellSpec={() => {
                setActiveCanvasApp(null);
                setDevLabInitialView("spec");
                setMode("developer_lab");
              }}
              onOpenDeveloperLab={() => {
                setActiveCanvasApp(null);
                setDevLabInitialView("projects");
                setMode("developer_lab");
              }}
              onOpenGovernanceOwner={() => {
                setActiveCanvasApp(null);
                setMarketplaceTab("governance");
                setMode("marketplace");
              }}
              onOpenSystemConfig={() => {
                setActiveCanvasApp(null);
                setMode("intent_settings");
              }}
              onDispatchManifest={dispatchDeveloperUIAction}
              onClose={() => setIsAdminDrawerOpen(false)}
            />
          </div>
        )}
      </AnimatePresence>

      {/* Right-Side User Overlay Drawer (Triggered by bottom-right Hamburger Icon) */}
      <AnimatePresence>
        {isUserDrawerOpen && (
          <div key="user_right_drawer">
            <UserRightDrawer
              userName={userName}
              currentMode={mode}
              colorScheme={themeConfig.mode}
              currentProductName={governance?.currentProduct.name || "Personal Advisor"}
              styleControls={styleControls}
              viewportMode={shellViewportMode}
              onToggleColorScheme={handleToggleLightDark}
              onOpenDesignSettings={() => {
                setActiveCanvasApp(null);
                setMode("design_settings");
              }}
              onOpenRallyStage={() => {
                setActiveCanvasApp(null);
                setMode("rally_stage");
              }}
              onOpenMarketplace={() => {
                setActiveCanvasApp(null);
                setMarketplaceTab("overview");
                setMode("marketplace");
              }}
              onOpenVoiceSettings={() => {
                setActiveCanvasApp(null);
                setMode("voice_settings");
              }}
              onOpenDISCSettings={() => {
                setActiveCanvasApp(null);
                setMode("disc_settings");
              }}
              onOpenDeveloperLab={() => {
                setActiveCanvasApp(null);
                setDevLabInitialView("projects");
                setMode("developer_lab");
              }}
              onToggleVisual={() => {
                setActiveCanvasApp(null);
                setMode(mode === "visual" ? "voice" : "visual");
              }}
              onToggleApps={() => {
                setActiveCanvasApp(null);
                setMode(mode === "apps" ? "voice" : "apps");
              }}
              onClose={() => setIsUserDrawerOpen(false)}
            />
          </div>
        )}
      </AnimatePresence>

      {/* Compact Notification Canvas (Class: Notifications, Target: Center) */}
      <AnimatePresence>
        {activeNotification && (
          <div key="notification_canvas">
            <NotificationCanvasModal
              manifest={activeNotification}
              styleControls={styleControls}
              onPrimaryAction={(notif) => {
                setMessages((prev) => [
                  ...prev,
                  {
                    id: `${Date.now()}-notif`,
                    role: "agent",
                    text: `Notification action confirmed: ${notif.title} (${notif.primaryActionLabel || "Confirmed"}).`,
                    timestamp: new Date(),
                  },
                ]);
              }}
              onDismiss={() => setActiveNotification(null)}
            />
          </div>
        )}
      </AnimatePresence>

      {/* Contextual Right-Click Hover Menu (Action: Right Click, Target: Hover) */}
      <AnimatePresence>
        {contextMenu && (
          <div key="context_hover_menu">
            <DesktopContextHoverMenu
              x={contextMenu.x}
              y={contextMenu.y}
              sourceLabel={contextMenu.sourceLabel}
              onOpenPrimary={contextMenu.onPrimary}
              onOpenFullScreenSample={() => dispatchDeveloperUIAction(SAMPLE_DEVELOPER_MANIFESTS[3])}
              onSendNotification={() => dispatchDeveloperUIAction(SAMPLE_DEVELOPER_MANIFESTS[2])}
              onOpenShellSpec={() => {
                setDevLabInitialView("spec");
                setMode("developer_lab");
              }}
              onOpenAdminControls={() => {
                setIsUserDrawerOpen(false);
                setIsAdminDrawerOpen(true);
              }}
              onClose={() => setContextMenu(null)}
            />
          </div>
        )}
      </AnimatePresence>

      {/* Interactive Product Preview & Explicit Boost/Purchase Consent Modal */}
      <AnimatePresence>
        {previewProduct && governance && (
          <ProductPreviewModal
            product={previewProduct}
            snapshot={governance}
            onClose={() => setPreviewProductId(null)}
            onStateChange={(next) => setGovernance(next)}
            onNotice={(noticeText) => {
              setMessages((prev) => [
                ...prev,
                {
                  id: `${Date.now()}-preview`,
                  role: 'agent',
                  text: noticeText,
                  timestamp: new Date(),
                },
              ]);
            }}
          />
        )}
      </AnimatePresence>

      {/* Opaque Glass Footer Interface */}
      <footer className="fixed bottom-0 left-0 right-0 h-24 aios-shell-surface border-t px-4 sm:px-8 md:px-12 flex items-center justify-between z-50">
        {mode === 'chat' ? (
          <div className="flex items-center w-full gap-4">
            <button 
              onClick={() => setMode('voice')}
              className="flex flex-col items-center gap-1 text-[var(--aios-text-muted)] hover:text-[var(--aios-accent)] transition-colors shrink-0"
            >
              <ArrowLeft className="w-6 h-6" />
              <span className="text-[10px] font-semibold">Back</span>
            </button>

            <form onSubmit={handleChatSubmit} className="flex-1 flex gap-2">
              <input 
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Type a message..."
                className="flex-1 bg-[var(--aios-surface-subtle)] border border-[var(--aios-border-subtle)] rounded-2xl px-5 py-3 focus:outline-none focus:border-[var(--aios-accent)] transition-colors text-[var(--aios-text-primary)] placeholder:text-[var(--aios-text-muted)]"
              />
              <button 
                type="submit"
                className="p-3 aios-accent-button rounded-2xl transition-colors shrink-0"
              >
                <Send className="w-5 h-5" />
              </button>
            </form>
          </div>
        ) : (
          <>
            {/* Bottom Left: Settings Gear (Left Admin Overlay) + Chat + 1st-Class Memory & Watchdog */}
            <div className="flex items-center gap-3 sm:gap-5 md:gap-6">
              <button
                type="button"
                aria-label="Open Left Side Admin Overlay"
                onClick={() => {
                  setIsUserDrawerOpen(false);
                  setIsAdminDrawerOpen((prev) => !prev);
                }}
                className={`flex flex-col items-center gap-1 transition-colors ${isAdminDrawerOpen ? '' : 'text-[var(--aios-text-muted)] hover:text-[var(--aios-text-primary)]'}`}
                style={{ color: isAdminDrawerOpen ? "var(--aios-accent)" : undefined }}
              >
                <Settings className={`w-5 h-5 sm:w-6 sm:h-6 transition-transform duration-300 ${isAdminDrawerOpen ? 'rotate-45' : ''}`} />
                <span className="text-[10px] font-semibold">Admin</span>
              </button>

              <button 
                type="button"
                onClick={() => {
                  setIsAdminDrawerOpen(false);
                  setIsUserDrawerOpen(false);
                  setActiveCanvasApp(null);
                  setMode('chat');
                }}
                className={`flex flex-col items-center gap-1 transition-colors ${mode === 'chat' ? '' : 'text-[var(--aios-text-muted)] hover:text-[var(--aios-text-primary)]'}`}
                style={{ color: mode === 'chat' ? "var(--aios-accent)" : undefined }}
              >
                <MessageSquare className="w-5 h-5 sm:w-6 sm:h-6" />
                <span className="text-[10px] font-semibold">Chat</span>
              </button>

              <button
                type="button"
                aria-label="Open Centralized Memory"
                onClick={() => {
                  setIsAdminDrawerOpen(false);
                  setIsUserDrawerOpen(false);
                  setActiveCanvasApp(null);
                  if (!memoryWatchdog) void refreshMemoryWatchdog();
                  setMode(mode === 'memory' ? 'voice' : 'memory');
                }}
                className={`relative flex flex-col items-center gap-1 transition-colors ${mode === 'memory' ? '' : 'text-[var(--aios-text-muted)] hover:text-[var(--aios-text-primary)]'}`}
                style={{ color: mode === 'memory' ? "var(--aios-accent)" : undefined }}
              >
                <Database className="w-5 h-5 sm:w-6 sm:h-6" />
                <span className="text-[10px] font-semibold">Memory</span>
                {memoryWatchdog && memoryWatchdog.amendments.filter((a) => a.status === "pending").length > 0 && (
                  <span className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-amber-500" />
                )}
              </button>

              <button
                type="button"
                aria-label="Open Watchdog Governance"
                onClick={() => {
                  setIsAdminDrawerOpen(false);
                  setIsUserDrawerOpen(false);
                  setActiveCanvasApp(null);
                  if (!memoryWatchdog) void refreshMemoryWatchdog();
                  setMode(mode === 'watchdog' ? 'voice' : 'watchdog');
                }}
                className={`relative flex flex-col items-center gap-1 transition-colors ${
                  mode === 'watchdog'
                    ? memoryWatchdog?.watchdog.mode === 'observe'
                      ? 'text-amber-600 dark:text-amber-300'
                      : ''
                    : 'text-[var(--aios-text-muted)] hover:text-[var(--aios-text-primary)]'
                }`}
                style={{
                  color:
                    mode === 'watchdog' && memoryWatchdog?.watchdog.mode !== 'observe'
                      ? "var(--aios-accent)"
                      : undefined,
                }}
              >
                {memoryWatchdog?.watchdog.mode === "observe" ? (
                  <ShieldAlert className="w-5 h-5 sm:w-6 sm:h-6" />
                ) : (
                  <ShieldCheck className="w-5 h-5 sm:w-6 sm:h-6" />
                )}
                <span className="text-[10px] font-semibold">Watchdog</span>
                {memoryWatchdog && memoryWatchdog.watchdog.approvalRequests.filter((a) => a.status === "pending").length > 0 && (
                  <span className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-amber-500" />
                )}
              </button>
            </div>

            {/* PTT Button — 100% inside the footer */}
            <div className="absolute left-1/2 -translate-x-1/2 flex flex-col items-center justify-center">
              <div className="relative">
                <AnimatePresence>
                  {isPTTActive && (
                    <motion.div
                      initial={{ scale: 0.85, opacity: 0 }}
                      animate={{ scale: 1.45, opacity: 1 }}
                      exit={{ scale: 1.8, opacity: 0 }}
                      transition={{ duration: 1.4, repeat: Infinity, ease: "easeOut" }}
                      className="absolute inset-0 rounded-full blur-lg"
                      style={{ backgroundColor: "var(--aios-accent-border)" }}
                    />
                  )}
                </AnimatePresence>
                
                <button 
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    void handlePTTDown();
                  }}
                  onPointerUp={handlePTTUp}
                  onPointerCancel={handlePTTUp}
                  className={`
                    relative z-10 w-14 h-14 md:w-16 md:h-16 rounded-full flex items-center justify-center transition-all duration-200 touch-none select-none aios-accent-button shadow-lg
                    ${isPTTActive ? 'scale-95' : ''}
                  `}
                >
                  <Mic className={`w-6 h-6 ${isPTTActive ? 'animate-pulse' : ''}`} />
                </button>
              </div>
              <span
                className={`text-[9px] font-semibold tracking-wide mt-1 transition-colors ${
                  isPTTActive ? '' : 'text-[var(--aios-text-muted)]'
                }`}
                style={{ color: isPTTActive ? "var(--aios-accent)" : undefined }}
              >
                {isPTTActive ? 'Listening...' : 'Hold to Speak'}
              </span>
            </div>

            {/* Bottom Right: Instant Light/Dark Toggle + Hamburger (Right Side User Menu) + User Profile Name, Mode & Colored Indicator */}
            <div className="flex items-center gap-3 sm:gap-4 md:gap-5">
              <button
                type="button"
                aria-label={`Switch to ${themeConfig.mode === "dark" ? "Light" : "Dark"} Mode`}
                title={`Switch to ${themeConfig.mode === "dark" ? "Light" : "Dark"} Mode`}
                onClick={handleToggleLightDark}
                className="flex flex-col items-center gap-1 text-[var(--aios-text-muted)] hover:text-[var(--aios-text-primary)] transition-colors"
              >
                {themeConfig.mode === "dark" ? (
                  <Sun className="w-5 h-5 sm:w-6 sm:h-6" />
                ) : (
                  <Moon className="w-5 h-5 sm:w-6 sm:h-6" />
                )}
                <span className="text-[10px] font-semibold">
                  {themeConfig.mode === "dark" ? "Light" : "Dark"}
                </span>
              </button>

              <button 
                type="button"
                aria-label="Open Right Side User Menu"
                onClick={() => {
                  setIsAdminDrawerOpen(false);
                  setIsUserDrawerOpen((prev) => !prev);
                }}
                className={`flex flex-col items-center gap-1 transition-colors ${isUserDrawerOpen ? '' : 'text-[var(--aios-text-muted)] hover:text-[var(--aios-text-primary)]'}`}
                style={{ color: isUserDrawerOpen ? "var(--aios-accent)" : undefined }}
              >
                <MenuIcon className="w-5 h-5 sm:w-6 sm:h-6" />
                <span className="text-[10px] font-semibold">Menu</span>
              </button>

              <div
                className="flex items-center gap-2.5 pl-3 sm:pl-4 md:pl-5 border-l border-[var(--aios-border-subtle)]"
                title={`Connection state: ${status}`}
              >
                <div className="flex flex-col items-end leading-tight">
                  <div className="flex items-center gap-2">
                    <span
                      aria-label={`System state: ${status}`}
                      className={`w-2 h-2 rounded-full shrink-0 transition-colors ${statusIndicatorColor}`}
                    />
                    <span className="text-xs sm:text-sm font-semibold text-[var(--aios-text-primary)] whitespace-nowrap">
                      {userName}
                    </span>
                  </div>
                  <span className="text-[11px] text-[var(--aios-text-muted)] whitespace-nowrap">
                    Admin
                  </span>
                </div>
                <div
                  className="hidden sm:flex w-8 h-8 rounded-lg border items-center justify-center text-xs font-bold shrink-0"
                  style={{
                    backgroundColor: "var(--aios-accent-soft)",
                    borderColor: "var(--aios-accent-border)",
                    color: "var(--aios-accent)",
                  }}
                >
                  {userName.charAt(0).toUpperCase()}
                </div>
              </div>
            </div>
          </>
        )}
      </footer>

      {/* Subtle Powered By Branding */}
      {!activeCanvasApp && mode !== 'marketplace' && mode !== 'workspace_detail' && mode !== 'developer_lab' && mode !== 'memory' && mode !== 'watchdog' && mode !== 'design_settings' && mode !== 'rally_stage' && (
        <div className="fixed bottom-28 left-6 md:left-12 opacity-55 flex items-center gap-2 pointer-events-none">
          <span className="text-[9px] font-semibold text-[var(--aios-text-muted)]">Powered by</span>
          <div className="flex items-center gap-1">
            <span className="font-bold text-xs text-[var(--aios-text-primary)]">CLEAR</span>
            <span className="font-bold text-xs" style={{ color: "var(--aios-accent)" }}>VOICE</span>
            <span className="text-[9px] font-mono text-[var(--aios-text-secondary)]">AI</span>
          </div>
        </div>
      )}
    </div>
  );
}
