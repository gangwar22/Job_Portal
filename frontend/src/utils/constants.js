export const JOB_CATEGORIES = [
  'All',
  'Cook',
  'Driver',
  'Cleaner',
  'Security Guard',
  'Helper',
  'Electrician',
  'Plumber',
  'Delivery',
  'Construction',
  'Domestic Help',
  'Other',
];

export const POST_JOB_CATEGORIES = JOB_CATEGORIES.filter((c) => c !== 'All');

export const WAGE_TYPES = ['Daily', 'Hourly', 'Per Job'];

export const MANUAL_AREAS = [
  { label: 'Connaught Place, New Delhi', lat: 28.6315, lng: 77.2167 },
  { label: 'Karol Bagh, New Delhi', lat: 28.6519, lng: 77.1905 },
  { label: 'Patel Nagar, New Delhi', lat: 28.6500, lng: 77.1700 },
  { label: 'Sector 14, Gurugram', lat: 28.4706, lng: 77.0439 },
  { label: 'Sector 62, Noida', lat: 28.6279, lng: 77.3649 },
  { label: 'Indiranagar, Bengaluru', lat: 12.9784, lng: 77.6408 },
  { label: 'Andheri West, Mumbai', lat: 19.1364, lng: 72.8296 },
];

export const STATUS_COLORS = {
  Open: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  'In Progress': 'bg-amber-100 text-amber-800 border-amber-200',
  Completed: 'bg-blue-100 text-blue-800 border-blue-200',
  Closed: 'bg-slate-200 text-slate-700 border-slate-300',
  Applied: 'bg-sky-100 text-sky-800 border-sky-200',
  Shortlisted: 'bg-amber-100 text-amber-800 border-amber-200',
  Rejected: 'bg-rose-100 text-rose-800 border-rose-200',
  Hired: 'bg-emerald-100 text-emerald-800 border-emerald-200',
};
