/**
 * Local user profiles for the AI OS Desktop front door.
 *
 * These functions are pure and dependency-free apart from node:crypto so the
 * same rules are used by the Host route, the storage-domain schema and the
 * verification suite. SMS delivery is handled by lib/verification.js through
 * the existing Twilio Verify-backed signup Worker; this module owns only the
 * local account, the in-memory challenge metadata bounds, and setup tokens.
 * The local API key and 50-request entitlement are still preview-only.
 */
import { createHash, randomBytes } from 'node:crypto'

export const PROFILE_DOCUMENT_VERSION = 1
export const PROFILE_FREE_REQUEST_LIMIT = 50
export const PROFILE_FREE_MAX_DESKTOPS = 1
export const PROFILE_PAID_MAX_DESKTOPS = 4
export const PROFILE_API_KEY_PREFIX = 'aios_preview_'
export const PROFILE_OTP_TTL_SECONDS = 600
export const PROFILE_OTP_MAX_ATTEMPTS = 5
export const PROFILE_PLANS = ['free', 'paid']
export const PROFILE_ROLES = ['admin', 'user']
export const PROFILE_GROUP_PREFIX = 'grp_'
export const MACHINE_ID_PREFIX = 'mach_'
export const MACHINE_REPORT_MAX_BYTES = 512 * 1024

/** A fresh single-document profile ledger. */
export function initialProfilesDocument() {
  return { version: PROFILE_DOCUMENT_VERSION, revision: 0, activeAccountId: null, accounts: [], groups: [], machine: null }
}

/**
 * Build the machine-scoped resource report record for the local user profile.
 * The machine id is stable: derived from the primary MAC + platform + arch on
 * first record, then preserved. Raw network identifiers stay in this local
 * profile record only; callers must redact them from shared evidence.
 */
export function buildMachineProfile(existing, report) {
  if (!report || typeof report !== 'object' || Array.isArray(report)) throw new Error('machine resource report must be an object')
  const previous = existing && typeof existing === 'object' && !Array.isArray(existing) ? existing : {}
  const platform = String((report.hardware && report.hardware.platform) || process.platform).trim()
  const arch = String((report.hardware && report.hardware.arch) || process.arch).trim()
  const mac = report.network && report.network.primary && typeof report.network.primary.macAddress === 'string'
    ? report.network.primary.macAddress.trim().toUpperCase()
    : ''
  const macUsable = /^([0-9A-F]{2}:){5}[0-9A-F]{2}$/.test(mac) && mac !== '00:00:00:00:00:00'
  let machineId = typeof previous.machineId === 'string' && /^mach_[a-z0-9]{8,64}$/.test(previous.machineId) ? previous.machineId : ''
  if (!machineId) {
    machineId = macUsable
      ? 'mach_' + createHash('sha256').update([platform, arch, mac].join('|')).digest('hex').slice(0, 16)
      : 'mach_' + randomBytes(8).toString('hex')
  }
  const observed = typeof report.observedAt === 'string' && Number.isFinite(Date.parse(report.observedAt)) ? new Date(report.observedAt).toISOString() : new Date().toISOString()
  const firstRecordedAt = typeof previous.firstRecordedAt === 'string' && Number.isFinite(Date.parse(previous.firstRecordedAt)) ? new Date(previous.firstRecordedAt).toISOString() : observed
  return {
    machineId,
    platform: platform || 'unknown',
    arch: arch || 'unknown',
    firstRecordedAt,
    lastRecordedAt: observed,
    resourceReport: report,
  }
}

function normalizeMachineProfile(raw) {
  if (raw === null || raw === undefined) return null
  if (typeof raw !== 'object' || Array.isArray(raw)) throw new Error('machine profile must be an object')
  const machineId = String(raw.machineId || '').trim()
  if (!/^mach_[a-z0-9]{8,64}$/.test(machineId)) throw new Error('invalid machine id')
  const platform = String(raw.platform || '').trim()
  if (!platform || platform.length > 60 || /[\u0000-\u001f\u007f]/.test(platform)) throw new Error('invalid machine platform')
  const arch = String(raw.arch || '').trim()
  if (!arch || arch.length > 60 || /[\u0000-\u001f\u007f]/.test(arch)) throw new Error('invalid machine architecture')
  const firstRecordedAt = isoOrEmpty(raw.firstRecordedAt)
  const lastRecordedAt = isoOrEmpty(raw.lastRecordedAt)
  if (!firstRecordedAt || !lastRecordedAt) throw new Error('machine timestamps are required')
  if (!raw.resourceReport || typeof raw.resourceReport !== 'object' || Array.isArray(raw.resourceReport)) throw new Error('machine resourceReport must be an object')
  if (typeof raw.resourceReport.schema !== 'string' || !raw.resourceReport.schema.startsWith('aios.resource-gate/')) throw new Error('machine resourceReport schema is invalid')
  if (!raw.resourceReport.gate || typeof raw.resourceReport.gate !== 'object' || Array.isArray(raw.resourceReport.gate)) throw new Error('machine resourceReport gate is missing')
  let serialized
  try { serialized = JSON.stringify(raw.resourceReport) } catch { throw new Error('machine resourceReport must be JSON-serializable') }
  if (!serialized || serialized.length > MACHINE_REPORT_MAX_BYTES) throw new Error('machine resourceReport is too large')
  return { machineId, platform, arch, firstRecordedAt, lastRecordedAt, resourceReport: raw.resourceReport }
}

/**
 * Validate and normalize a U.S. phone number to E.164.
 * Accepts common U.S. formatting, a leading country code 1, or +1.
 */
export function normalizeUsPhone(value) {
  const raw = String(value === undefined || value === null ? '' : value).trim()
  if (!raw) return { ok: false, error: 'Enter a U.S. phone number.' }
  const compact = raw.replace(/[\s().-]/g, '')
  if (!/^\+?1?\d+$/.test(compact)) return { ok: false, error: 'Enter a 10-digit U.S. phone number.' }
  let digits = compact.replace(/^\+/, '')
  if (digits.length === 11 && digits.startsWith('1')) digits = digits.slice(1)
  if (digits.length !== 10) return { ok: false, error: 'Enter a 10-digit U.S. phone number.' }
  if (digits[0] < '2' || digits[3] < '2') return { ok: false, error: 'Enter a valid U.S. phone number.' }
  return {
    ok: true,
    e164: '+1' + digits,
    formatted: '(' + digits.slice(0, 3) + ') ' + digits.slice(3, 6) + '-' + digits.slice(6),
  }
}

/** Validate the admin contact fields. Names are required; email must look like an email. */
export function validateProfileContact(input) {
  const source = input && typeof input === 'object' ? input : {}
  const firstName = String(source.firstName === undefined || source.firstName === null ? '' : source.firstName).trim()
  const lastName = String(source.lastName === undefined || source.lastName === null ? '' : source.lastName).trim()
  const email = String(source.email === undefined || source.email === null ? '' : source.email).trim()
  const badControl = /[\u0000-\u001f\u007f]/
  if (!firstName) return { ok: false, error: 'Enter your first name.' }
  if (firstName.length > 80 || badControl.test(firstName)) return { ok: false, error: 'Enter a first name of at most 80 characters.' }
  if (!lastName) return { ok: false, error: 'Enter your last name.' }
  if (lastName.length > 80 || badControl.test(lastName)) return { ok: false, error: 'Enter a last name of at most 80 characters.' }
  if (!email || email.length > 254 || badControl.test(email) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: 'Enter a valid email address.' }
  }
  return { ok: true, firstName, lastName, email }
}

/** A local preview key. It is deliberately NOT a Cloudflare AI Gateway token. */
export function generateProfileApiKey() {
  return PROFILE_API_KEY_PREFIX + randomBytes(24).toString('hex')
}

/** Opaque local account id. */
export function generateProfileId() {
  return 'usr_' + randomBytes(8).toString('hex')
}

/** Opaque local group id. */
export function generateGroupId() {
  return PROFILE_GROUP_PREFIX + randomBytes(8).toString('hex')
}

/** Opaque capability for the short window between OTP verification and profile activation. */
export function generateSetupToken() {
  return 'setup_' + randomBytes(16).toString('hex')
}

function isoOrEmpty(value) {
  if (value === undefined || value === null || value === '') return ''
  if (typeof value !== 'string' || !Number.isFinite(Date.parse(value))) throw new Error('invalid profile timestamp')
  return new Date(value).toISOString()
}

function normalizeProfilePlan(value) {
  const plan = String(value === undefined || value === null ? 'free' : value).toLowerCase()
  if (!PROFILE_PLANS.includes(plan)) throw new Error('unsupported profile plan')
  return plan
}

/** Limits derived from the plan; the caller never supplies these. */
export function profilePlanLimits(plan) {
  return normalizeProfilePlan(plan) === 'paid'
    ? { requestLimit: null, maxDesktops: PROFILE_PAID_MAX_DESKTOPS }
    : { requestLimit: PROFILE_FREE_REQUEST_LIMIT, maxDesktops: PROFILE_FREE_MAX_DESKTOPS }
}

/** Normalize one account record from the local ledger. Throws when it is invalid. */
export function validateProfileAccountEntry(entry) {
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) throw new Error('invalid profile account')
  const id = String(entry.id || '').trim()
  if (!/^usr_[a-z0-9]{8,64}$/.test(id)) throw new Error('invalid profile account id')
  const role = String(entry.role || 'admin').trim().toLowerCase()
  if (!PROFILE_ROLES.includes(role)) throw new Error('unsupported profile role')
  const plan = normalizeProfilePlan(entry.plan)
  const phone = normalizeUsPhone(entry.phone)
  if (!phone.ok) throw new Error('invalid profile phone: ' + phone.error)
  const apiKey = String(entry.apiKey || '').trim()
  if (!apiKey.startsWith(PROFILE_API_KEY_PREFIX) || !/^aios_preview_[a-f0-9]{32,128}$/.test(apiKey)) throw new Error('invalid profile API key')
  const firstName = String(entry.firstName === undefined || entry.firstName === null ? '' : entry.firstName).trim()
  const lastName = String(entry.lastName === undefined || entry.lastName === null ? '' : entry.lastName).trim()
  const email = String(entry.email === undefined || entry.email === null ? '' : entry.email).trim()
  const profileComplete = entry.profileComplete === true
  if (profileComplete) {
    const contact = validateProfileContact({ firstName, lastName, email })
    if (!contact.ok) throw new Error('invalid profile contact: ' + contact.error)
  } else {
    if (firstName.length > 80 || lastName.length > 80 || email.length > 254) throw new Error('invalid profile contact length')
  }
  if (!Array.isArray(entry.desktops) || entry.desktops.length < 1 || entry.desktops.length > PROFILE_PAID_MAX_DESKTOPS) {
    throw new Error('invalid profile desktops')
  }
  const limits = profilePlanLimits(plan)
  if (entry.desktops.length > limits.maxDesktops) throw new Error('profile desktops exceed plan limit')
  const desktopIds = new Set()
  const desktops = entry.desktops.map((desktop) => {
    if (!desktop || typeof desktop !== 'object' || Array.isArray(desktop)) throw new Error('invalid profile desktop')
    const desktopId = String(desktop.id || '').trim()
    const name = String(desktop.name || '').trim()
    if (!/^[a-z0-9][a-z0-9-]{1,31}$/.test(desktopId) || desktopIds.has(desktopId)) throw new Error('invalid profile desktop id')
    if (!name || name.length > 60 || /[\u0000-\u001f\u007f]/.test(name)) throw new Error('invalid profile desktop name')
    desktopIds.add(desktopId)
    return { id: desktopId, name }
  })
  if (plan === 'free' && desktops.length !== 1) throw new Error('a free profile has one desktop')
  if (plan === 'free' && desktops[0].name !== 'User 1') throw new Error('the free profile desktop must be User 1')
  const phoneVerifiedAt = isoOrEmpty(entry.phoneVerifiedAt)
  const pendingInvite = entry.pendingInvite === true
  if (pendingInvite) {
    if (phoneVerifiedAt) throw new Error('a pending invitation cannot have a verified phone timestamp')
    if (profileComplete || entry.activatedAt || entry.onboardedAt) throw new Error('a pending invitation cannot be active or complete')
  } else if (!phoneVerifiedAt) {
    throw new Error('profile phone is not verified')
  }
  const createdAt = isoOrEmpty(entry.createdAt)
  const updatedAt = isoOrEmpty(entry.updatedAt)
  if (!createdAt || !updatedAt) throw new Error('profile timestamps are required')
  const createdBy = String(entry.createdBy === undefined || entry.createdBy === null || entry.createdBy === '' ? 'self-signup' : entry.createdBy).trim()
  if (createdBy !== 'self-signup' && !/^usr_[a-z0-9]{8,64}$/.test(createdBy)) throw new Error('invalid profile creator')
  const disabled = entry.disabled === true
  if (entry.memberships !== undefined && !Array.isArray(entry.memberships)) throw new Error('invalid profile group membership')
  const membershipSeen = new Set()
  const memberships = (entry.memberships || []).map((membership) => {
    if (!membership || typeof membership !== 'object' || Array.isArray(membership)) throw new Error('invalid profile group membership')
    const groupId = String(membership.groupId || '').trim()
    if (!/^grp_[a-z0-9]{8,64}$/.test(groupId) || membershipSeen.has(groupId)) throw new Error('invalid profile group membership')
    membershipSeen.add(groupId)
    const memberRole = String(membership.role || 'customer').trim().toLowerCase()
    if (!['owner', 'admin', 'customer'].includes(memberRole)) throw new Error('unsupported group member role')
    const memberStatus = String(membership.status || 'active').trim().toLowerCase()
    if (!['active', 'suspended'].includes(memberStatus)) throw new Error('unsupported group member status')
    const joinedAt = isoOrEmpty(membership.joinedAt)
    if (!joinedAt) throw new Error('profile group membership joinedAt is required')
    const invitedBy = String(membership.invitedBy || '').trim()
    if (invitedBy && !/^usr_[a-z0-9]{8,64}$/.test(invitedBy)) throw new Error('invalid profile group member inviter')
    return { groupId, role: memberRole, status: memberStatus, joinedAt, invitedBy: invitedBy || null }
  })
  let webProfile = null
  if (entry.webProfile !== undefined && entry.webProfile !== null) {
    if (typeof entry.webProfile !== 'object' || Array.isArray(entry.webProfile)) throw new Error('invalid web profile')
    const webCreatedAt = isoOrEmpty(entry.webProfile.createdAt)
    const webCreatedBy = String(entry.webProfile.createdBy || '').trim()
    if (!webCreatedAt || !/^usr_[a-z0-9]{8,64}$/.test(webCreatedBy)) throw new Error('invalid web profile metadata')
    webProfile = { createdAt: webCreatedAt, createdBy: webCreatedBy }
  }
  const workspaceId = String(entry.workspaceId === undefined || entry.workspaceId === null ? '' : entry.workspaceId).trim()
  if (workspaceId && (workspaceId.length > 100 || /[\u0000-\u001f\u007f\s]/.test(workspaceId))) throw new Error('invalid profile workspace id')
  const workspacePath = String(entry.workspacePath === undefined || entry.workspacePath === null ? '' : entry.workspacePath).trim()
  if (workspacePath && (workspacePath.length > 1000 || /[\u0000-\u001f\u007f]/.test(workspacePath))) throw new Error('invalid profile workspace path')
  return {
    id,
    role,
    plan,
    phone: phone.e164,
    phoneVerifiedAt,
    apiKey,
    firstName,
    lastName,
    email,
    profileComplete,
    desktops,
    createdAt,
    updatedAt,
    createdBy,
    disabled,
    pendingInvite,
    webProfile,
    memberships,
    activatedAt: isoOrEmpty(entry.activatedAt) || null,
    onboardedAt: isoOrEmpty(entry.onboardedAt) || null,
    workspaceId: workspaceId || null,
    workspacePath: workspacePath || null,
  }
}

/** Validate and normalize the local profile ledger. */
export function validateProfilesDocument(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('profile document must be an object')
  if (raw.version !== PROFILE_DOCUMENT_VERSION) throw new Error('unsupported profile document version')
  if (!Number.isInteger(raw.revision) || raw.revision < 0) throw new Error('profile revision must be a non-negative integer')
  if (!Array.isArray(raw.accounts)) throw new Error('profile accounts must be an array')
  if (raw.accounts.length > 500) throw new Error('too many profile accounts')
  const accounts = raw.accounts.map(validateProfileAccountEntry)
  if (raw.groups !== undefined && !Array.isArray(raw.groups)) throw new Error('profile groups must be an array')
  if (Array.isArray(raw.groups) && raw.groups.length > 200) throw new Error('too many profile groups')
  const groups = (raw.groups || []).map((group) => {
    if (!group || typeof group !== 'object' || Array.isArray(group)) throw new Error('invalid profile group')
    const id = String(group.id || '').trim()
    if (!/^grp_[a-z0-9]{8,64}$/.test(id)) throw new Error('invalid profile group id')
    const name = String(group.name || '').trim()
    if (!name || name.length > 80 || /[\u0000-\u001f\u007f]/.test(name)) throw new Error('invalid profile group name')
    const description = String(group.description === undefined || group.description === null ? '' : group.description).trim()
    if (description.length > 280 || /[\u0000-\u001f\u007f]/.test(description)) throw new Error('invalid profile group description')
    const createdAt = isoOrEmpty(group.createdAt)
    const updatedAt = isoOrEmpty(group.updatedAt)
    if (!createdAt || !updatedAt) throw new Error('profile group timestamps are required')
    const createdBy = String(group.createdBy || '').trim()
    if (!/^usr_[a-z0-9]{8,64}$/.test(createdBy)) throw new Error('invalid profile group creator')
    const type = String(group.type || 'agency').trim().toLowerCase()
    if (!['agency', 'agents'].includes(type)) throw new Error('unsupported profile group type')
    const ownerUserId = String(group.ownerUserId || '').trim()
    if (!/^usr_[a-z0-9]{8,64}$/.test(ownerUserId)) throw new Error('invalid profile group owner')
    const creator = String(group.createdBy || ownerUserId).trim()
    if (!/^usr_[a-z0-9]{8,64}$/.test(creator)) throw new Error('invalid profile group creator')
    return { id, type, name, description, ownerUserId, createdAt, updatedAt, createdBy: creator }
  })
  const ids = new Set()
  const phones = new Set()
  const workspaces = new Set()
  const groupIds = new Set()
  const groupNames = new Set()
  for (const group of groups) {
    if (groupIds.has(group.id)) throw new Error('duplicate profile group id')
    groupIds.add(group.id)
    const nameKey = group.name.toLowerCase()
    if (groupNames.has(nameKey)) throw new Error('duplicate profile group name')
    groupNames.add(nameKey)
  }
  for (const account of accounts) {
    if (ids.has(account.id)) throw new Error('duplicate profile account id')
    if (phones.has(account.phone)) throw new Error('duplicate profile phone')
    if (account.workspaceId) {
      if (workspaces.has(account.workspaceId)) throw new Error('duplicate profile workspace')
      workspaces.add(account.workspaceId)
    }
    ids.add(account.id)
    phones.add(account.phone)
    for (const membership of account.memberships) {
      if (!groupIds.has(membership.groupId)) throw new Error('profile group membership references an unknown group')
    }
  }
  for (const group of groups) {
    const owner = accounts.find((account) => account.id === group.ownerUserId)
    if (!owner) throw new Error('profile group owner does not exist')
    if (owner.disabled) throw new Error('profile group owner must be an active owner')
    const ownerMembership = owner.memberships.find((membership) => membership.groupId === group.id)
    if (!ownerMembership || ownerMembership.role !== 'owner' || ownerMembership.status !== 'active') throw new Error('profile group owner must be an active owner')
    const activeOwners = accounts.filter((account) => !account.disabled && account.memberships.some((membership) => membership.groupId === group.id && membership.role === 'owner' && membership.status === 'active'))
    if (activeOwners.length === 0) throw new Error('an agency group must keep at least one active owner')
  }
  if (accounts.length > 0 && !accounts.some((account) => account.role === 'admin')) throw new Error('at least one admin profile is required')
  const activeAccountId = raw.activeAccountId === undefined || raw.activeAccountId === null || raw.activeAccountId === ''
    ? null
    : String(raw.activeAccountId).trim()
  if (activeAccountId) {
    const active = accounts.find((account) => account.id === activeAccountId)
    if (!active) throw new Error('active profile account does not exist')
    if (!active.profileComplete) throw new Error('active profile account is not complete')
    if (active.disabled) throw new Error('active profile account is disabled')
  }
  const machine = normalizeMachineProfile(raw.machine)
  return { version: PROFILE_DOCUMENT_VERSION, revision: raw.revision, activeAccountId, accounts, groups, machine }
}

/** The client-safe shape of one account plus the limits derived from its plan. */
export function publicProfileAccount(account) {
  if (!account || typeof account !== 'object') return null
  const limits = profilePlanLimits(account.plan)
  return {
    id: account.id,
    role: account.role,
    plan: account.plan,
    phone: account.phone,
    phoneFormatted: normalizeUsPhone(account.phone).formatted || account.phone,
    phoneVerifiedAt: account.phoneVerifiedAt || '',
    firstName: account.firstName,
    lastName: account.lastName,
    email: account.email,
    profileComplete: account.profileComplete === true,
    apiKey: account.apiKey,
    requestLimit: limits.requestLimit,
    maxDesktops: limits.maxDesktops,
    desktops: account.desktops.map((desktop) => ({ id: desktop.id, name: desktop.name })),
    createdAt: account.createdAt,
    updatedAt: account.updatedAt,
    createdBy: account.createdBy || 'self-signup',
    disabled: account.disabled === true,
    pendingInvite: account.pendingInvite === true,
    webProfile: account.webProfile || null,
    memberships: (account.memberships || []).map((membership) => ({ groupId: membership.groupId, role: membership.role, status: membership.status, joinedAt: membership.joinedAt, invitedBy: membership.invitedBy || null })),
    activatedAt: account.activatedAt || null,
    onboardedAt: account.onboardedAt || null,
    workspaceId: account.workspaceId || null,
    workspacePath: account.workspacePath || null,
  }
}

/** The client-safe shape of a local group. */
export function publicProfileGroup(group) {
  if (!group || typeof group !== 'object') return null
  return {
    id: group.id,
    type: group.type || 'agency',
    name: group.name,
    description: group.description || '',
    ownerUserId: group.ownerUserId,
    createdAt: group.createdAt,
    updatedAt: group.updatedAt,
    createdBy: group.createdBy,
  }
}
