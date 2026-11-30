export const ROLE_LABELS = {
  citizen: 'Citizen',
  admin: 'Administrator',
  rescue_team: 'Rescue Team',
  volunteer: 'Volunteer',
  hospital_admin: 'Hospital Admin',
  relief_camp_admin: 'Relief Camp Admin',
};

export const ROLE_HOME = {
  citizen: '/citizen',
  admin: '/admin',
  rescue_team: '/rescue',
  volunteer: '/volunteer',
  hospital_admin: '/hospital',
  relief_camp_admin: '/shelter',
};

export const CATEGORY_OPTIONS = [
  { value: 'flood', label: 'Flood' },
  { value: 'earthquake', label: 'Earthquake' },
  { value: 'fire', label: 'Fire Accident' },
  { value: 'road_accident', label: 'Road Accident' },
  { value: 'medical', label: 'Medical Emergency' },
  { value: 'building_collapse', label: 'Building Collapse' },
  { value: 'missing_person', label: 'Missing Person' },
  { value: 'other', label: 'Other Disaster' },
];

export const VULNERABLE_OPTIONS = [
  { value: 'children', label: 'Children' },
  { value: 'elderly', label: 'Elderly' },
  { value: 'pregnant', label: 'Pregnant Women' },
  { value: 'disabled', label: 'Persons with Disabilities' },
  { value: 'chronically_ill', label: 'Chronically Ill' },
];

export const STATUS_META = {
  submitted: { label: 'Submitted', tone: 'bg-slate-100 text-slate-700 border-slate-200' },
  under_verification: { label: 'Under Verification', tone: 'bg-amber-50 text-amber-800 border-amber-200' },
  verified: { label: 'Verified', tone: 'bg-blue-50 text-blue-800 border-blue-200' },
  awaiting_assignment: { label: 'Awaiting Assignment', tone: 'bg-orange-50 text-orange-800 border-orange-200' },
  team_assigned: { label: 'Team Assigned', tone: 'bg-indigo-50 text-indigo-800 border-indigo-200' },
  team_en_route: { label: 'Team En Route', tone: 'bg-sky-50 text-sky-800 border-sky-200' },
  team_arrived: { label: 'Team Arrived', tone: 'bg-cyan-50 text-cyan-800 border-cyan-200' },
  rescue_in_progress: { label: 'Rescue in Progress', tone: 'bg-purple-50 text-purple-800 border-purple-200' },
  resolved: { label: 'Resolved', tone: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  rejected: { label: 'Rejected', tone: 'bg-red-50 text-red-700 border-red-200' },
  cancelled: { label: 'Cancelled', tone: 'bg-slate-100 text-slate-500 border-slate-200' },
};

export const PRIORITY_META = {
  critical: { label: 'Critical', tone: 'bg-red-100 text-red-800 border-red-300' },
  high: { label: 'High', tone: 'bg-orange-100 text-orange-800 border-orange-300' },
  medium: { label: 'Medium', tone: 'bg-amber-100 text-amber-800 border-amber-300' },
  low: { label: 'Low', tone: 'bg-slate-100 text-slate-700 border-slate-300' },
};

export const RESOURCE_CATEGORY_OPTIONS = [
  { value: 'food_packets', label: 'Food Packets' },
  { value: 'drinking_water', label: 'Drinking Water' },
  { value: 'medicines', label: 'Medicines' },
  { value: 'first_aid_kits', label: 'First-Aid Kits' },
  { value: 'rescue_boats', label: 'Rescue Boats' },
  { value: 'ambulances', label: 'Ambulances' },
  { value: 'tents', label: 'Tents' },
  { value: 'blankets', label: 'Blankets' },
  { value: 'rescue_equipment', label: 'Rescue Equipment' },
];

export const SPECIALIZATION_OPTIONS = [
  { value: 'flood_rescue', label: 'Flood Rescue' },
  { value: 'fire_rescue', label: 'Fire Rescue' },
  { value: 'medical_rescue', label: 'Medical Rescue' },
  { value: 'search_and_rescue', label: 'Search and Rescue' },
  { value: 'disaster_recovery', label: 'Disaster Recovery' },
];

export const DEFAULT_CENTER = [9.9816, 76.2865]; // Kochi / Ernakulam flood rescue demo center

export function formatDateTime(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatLabel(str = '') {
  return str.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export function getEffectivePriority(incident) {
  if (!incident) return 'medium';
  return (
    incident.priorityOverride?.level ||
    incident.priorityRecommendation?.level ||
    incident.severity ||
    'medium'
  );
}
