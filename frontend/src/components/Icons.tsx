import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement>;

export function ExFlowMark(props: IconProps) {
  return (
    <svg viewBox="0 0 28 28" fill="none" aria-hidden="true" {...props}>
      <rect width="28" height="28" rx="6" fill="currentColor" fillOpacity="0.12" />
      <path
        d="M7 9.5H20M7 14H16.5M7 18.5H13M17.5 16L21 19.5M21 16L17.5 19.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function DashboardIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true" {...props}>
      <rect x="3" y="3" width="6" height="6" rx="1.5" />
      <rect x="11" y="3" width="6" height="4" rx="1.5" />
      <rect x="11" y="9" width="6" height="8" rx="1.5" />
      <rect x="3" y="11" width="6" height="6" rx="1.5" />
    </svg>
  );
}

export function TransactionsIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M4 6.5H16M13 3.5L16 6.5L13 9.5" />
      <path d="M16 13.5H4M7 10.5L4 13.5L7 16.5" />
    </svg>
  );
}

export function AnalyticsIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M3.5 16.5H16.5" />
      <path d="M6 13.5V9.5M10 13.5V5.5M14 13.5V7.5" />
    </svg>
  );
}

export function ObligationsIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <rect x="3" y="4.5" width="14" height="11" rx="2" />
      <path d="M3 8.5H17M6.5 12H10" />
    </svg>
  );
}

export function SettingsIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <circle cx="10" cy="10" r="2.6" />
      <path d="M10 3V4.5M10 15.5V17M3 10H4.5M15.5 10H17M5.05 5.05L6.1 6.1M13.9 13.9L14.95 14.95M14.95 5.05L13.9 6.1M6.1 13.9L5.05 14.95" />
    </svg>
  );
}

export function SidebarToggleIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <rect x="3" y="4" width="14" height="12" rx="2" />
      <path d="M8 4V16" />
    </svg>
  );
}

export function MenuIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true" {...props}>
      <path d="M3.5 5.5H16.5M3.5 10H16.5M3.5 14.5H16.5" />
    </svg>
  );
}

export function EyeIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M2.5 10C4.2 6.8 6.8 5.2 10 5.2C13.2 5.2 15.8 6.8 17.5 10C15.8 13.2 13.2 14.8 10 14.8C6.8 14.8 4.2 13.2 2.5 10Z" />
      <circle cx="10" cy="10" r="2.2" />
    </svg>
  );
}

export function EyeOffIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M3 3L17 17" />
      <path d="M8.5 5.4C9 5.3 9.5 5.2 10 5.2C13.2 5.2 15.8 6.8 17.5 10C16.8 11.4 15.8 12.5 14.7 13.3" />
      <path d="M11.8 14.5C11.2 14.7 10.6 14.8 10 14.8C6.8 14.8 4.2 13.2 2.5 10C3.3 8.4 4.5 7.1 5.9 6.3" />
    </svg>
  );
}

export function SunIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true" {...props}>
      <circle cx="10" cy="10" r="3.2" />
      <path d="M10 2.5V4M10 16V17.5M2.5 10H4M16 10H17.5M4.7 4.7L5.8 5.8M14.2 14.2L15.3 15.3M15.3 4.7L14.2 5.8M5.8 14.2L4.7 15.3" />
    </svg>
  );
}

export function MoonIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M16.2 12.6A6.5 6.5 0 0 1 7.4 3.8A6.5 6.5 0 1 0 16.2 12.6Z" />
    </svg>
  );
}

export function PlusIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true" {...props}>
      <path d="M10 4.5V15.5M4.5 10H15.5" />
    </svg>
  );
}

export function CloseIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true" {...props}>
      <path d="M5 5L15 15M15 5L5 15" />
    </svg>
  );
}

export function ChevronDownIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M5.5 7.5L10 12L14.5 7.5" />
    </svg>
  );
}

export function ArrowRightIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M4.5 10H15.5M11.5 6L15.5 10L11.5 14" />
    </svg>
  );
}

export function SearchIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <circle cx="9" cy="9" r="5.5" />
      <path d="M13.2 13.2L16.8 16.8" />
    </svg>
  );
}

export function EditIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M13.5 3.5L16.5 6.5L7.5 15.5H4.5V12.5L13.5 3.5Z" />
      <path d="M11.5 5.5L14.5 8.5" />
    </svg>
  );
}

export function TrashIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M4.5 5.5H15.5M7.5 5.5V4C7.5 3.45 7.95 3 8.5 3H11.5C12.05 3 12.5 3.45 12.5 4V5.5" />
      <path d="M6 5.5L6.7 15.6C6.75 16.35 7.38 17 8.15 17H11.85C12.62 17 13.25 16.35 13.3 15.6L14 5.5" />
    </svg>
  );
}

export function LinkIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M8.5 11.5L11.5 8.5" />
      <path d="M11 6.5L12.7 4.8C13.9 3.6 15.8 3.6 17 4.8C18.2 6 18.2 7.9 17 9.1L14.8 11.3C13.6 12.5 11.7 12.5 10.5 11.3" />
      <path d="M9 13.5L7.3 15.2C6.1 16.4 4.2 16.4 3 15.2C1.8 14 1.8 12.1 3 10.9L5.2 8.7C6.4 7.5 8.3 7.5 9.5 8.7" />
    </svg>
  );
}

export function ChevronLeftIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M12.5 5.5L7.5 10L12.5 14.5" />
    </svg>
  );
}

export function ChevronRightIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M7.5 5.5L12.5 10L7.5 14.5" />
    </svg>
  );
}

export function InfoIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <circle cx="10" cy="10" r="7" />
      <path d="M10 9.2V13.5M10 6.5H10.01" />
    </svg>
  );
}

export function CheckCircleIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <circle cx="10" cy="10" r="7" />
      <path d="M7 10.2L9.2 12.4L13.3 8.2" />
    </svg>
  );
}

export function AlertCircleIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <circle cx="10" cy="10" r="7" />
      <path d="M10 6.5V10.5M10 13.5H10.01" />
    </svg>
  );
}

export function LogoutIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M12.5 5V4.2C12.5 3.54 11.96 3 11.3 3H5.2C4.54 3 4 3.54 4 4.2V15.8C4 16.46 4.54 17 5.2 17H11.3C11.96 17 12.5 16.46 12.5 15.8V15" />
      <path d="M8.5 10H16.5M14 7.5L16.5 10L14 12.5" />
    </svg>
  );
}
