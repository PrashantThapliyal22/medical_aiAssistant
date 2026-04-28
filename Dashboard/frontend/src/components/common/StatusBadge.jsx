import './StatusBadge.css';

const COLOR_MAP = {
  // Appointment statuses
  scheduled:  'blue',
  confirmed:  'green',
  completed:  'teal',
  cancelled:  'red',
  no_show:    'gray',
  // Bill statuses
  draft:      'gray',
  sent:       'blue',
  paid:       'green',
  overdue:    'red',
  // Doctor
  true:       'green',
  false:      'gray',
  // Roles
  admin:      'purple',
  doctor:     'green',
  staff:      'gray',
};

export default function StatusBadge({ value }) {
  const key   = String(value).toLowerCase().replace(' ', '_');
  const color = COLOR_MAP[key] || 'gray';
  const label = String(value).replace('_', ' ');
  return <span className={`status-badge status-badge--${color}`}>{label}</span>;
}
