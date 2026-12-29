import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;

function Base({ className = "h-4 w-4", children, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      {...props}
    >
      {children}
    </svg>
  );
}

export const ArrowRightIcon = (p: IconProps) => (
  <Base {...p}><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></Base>
);
export const ArrowLeftIcon = (p: IconProps) => (
  <Base {...p}><path d="M19 12H5" /><path d="m11 6-6 6 6 6" /></Base>
);
export const ArrowUpRightIcon = (p: IconProps) => (
  <Base {...p}><path d="M7 17 17 7" /><path d="M8 7h9v9" /></Base>
);
export const CheckIcon = (p: IconProps) => (
  <Base {...p}><path d="m5 12 5 5L20 7" /></Base>
);
export const CheckCircleIcon = (p: IconProps) => (
  <Base {...p}><circle cx="12" cy="12" r="9" /><path d="m8.5 12 2.5 2.5 4.5-5" /></Base>
);
export const XCircleIcon = (p: IconProps) => (
  <Base {...p}><circle cx="12" cy="12" r="9" /><path d="m9 9 6 6M15 9l-6 6" /></Base>
);
export const XIcon = (p: IconProps) => (
  <Base {...p}><path d="M6 6l12 12M18 6 6 18" /></Base>
);
export const MenuIcon = (p: IconProps) => (
  <Base {...p}><path d="M4 7h16M4 12h16M4 17h16" /></Base>
);
export const SearchIcon = (p: IconProps) => (
  <Base {...p}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></Base>
);
export const PlusIcon = (p: IconProps) => (
  <Base {...p}><path d="M12 5v14M5 12h14" /></Base>
);
export const TrashIcon = (p: IconProps) => (
  <Base {...p}><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></Base>
);
export const EditIcon = (p: IconProps) => (
  <Base {...p}><path d="M4 20h4l11-11-4-4L4 16v4z" /></Base>
);
export const PlayIcon = (p: IconProps) => (
  <Base {...p}><path d="M7 5l12 7-12 7V5z" /></Base>
);
export const PauseIcon = (p: IconProps) => (
  <Base {...p}><path d="M8 5v14M16 5v14" /></Base>
);
export const ResetIcon = (p: IconProps) => (
  <Base {...p}><path d="M4 12a8 8 0 1 0 2.5-5.8L4 9" /><path d="M4 4v5h5" /></Base>
);
export const SkipBackIcon = (p: IconProps) => (
  <Base {...p}><path d="M6 6v12M18 6l-8 6 8 6V6z" /></Base>
);
export const SkipForwardIcon = (p: IconProps) => (
  <Base {...p}><path d="M18 6v12M6 6l8 6-8 6V6z" /></Base>
);
export const UndoIcon = (p: IconProps) => (
  <Base {...p}><path d="M9 14 4 9l5-5" /><path d="M4 9h10a6 6 0 0 1 0 12h-2" /></Base>
);
export const RedoIcon = (p: IconProps) => (
  <Base {...p}><path d="m15 14 5-5-5-5" /><path d="M20 9H10a6 6 0 0 0 0 12h2" /></Base>
);
export const UploadIcon = (p: IconProps) => (
  <Base {...p}><path d="M12 16V4m0 0-4 4m4-4 4 4" /><path d="M4 18h16" /></Base>
);
export const SaveIcon = (p: IconProps) => (
  <Base {...p}><path d="M5 4h11l3 3v13H5V4z" /><path d="M8 4v5h8V4M8 20v-6h8v6" /></Base>
);
export const CopyIcon = (p: IconProps) => (
  <Base {...p}><rect x="9" y="9" width="11" height="11" rx="1.5" /><path d="M5 15V5h10" /></Base>
);
export const LockIcon = (p: IconProps) => (
  <Base {...p}><rect x="5" y="11" width="14" height="9" rx="1.5" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></Base>
);
export const ShieldIcon = (p: IconProps) => (
  <Base {...p}><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z" /><path d="m9 12 2 2 4-4" /></Base>
);
export const ShieldAlertIcon = (p: IconProps) => (
  <Base {...p}><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z" /><path d="M12 8v5M12 16h.01" /></Base>
);
export const ChevronDownIcon = (p: IconProps) => (
  <Base {...p}><path d="m6 9 6 6 6-6" /></Base>
);
export const ChevronUpIcon = (p: IconProps) => (
  <Base {...p}><path d="m6 15 6-6 6 6" /></Base>
);
export const SendIcon = (p: IconProps) => (
  <Base {...p}><path d="m3 11 18-8-8 18-2.5-7.5L3 11z" /></Base>
);
export const ClockIcon = (p: IconProps) => (
  <Base {...p}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></Base>
);
export const LogOutIcon = (p: IconProps) => (
  <Base {...p}><path d="M9 4H5v16h4M16 17l5-5-5-5M21 12H9" /></Base>
);
export const SidebarIcon = (p: IconProps) => (
  <Base {...p}><rect x="3" y="4" width="18" height="16" rx="1.5" /><path d="M9 4v16" /></Base>
);
export const WifiOffIcon = (p: IconProps) => (
  <Base {...p}><path d="M2 2l20 20M8.5 16.5a5 5 0 0 1 7 0M5 12.8a10 10 0 0 1 5.2-2.6M16.2 10.6a10 10 0 0 1 2.8 2.2M12 20h.01" /></Base>
);
export const ExternalLinkIcon = (p: IconProps) => (
  <Base {...p}><path d="M14 4h6v6M20 4l-9 9M10 6H5v13h13v-5" /></Base>
);
export const SlidersIcon = (p: IconProps) => (
  <Base {...p}><path d="M4 6h10M18 6h2M14 4v4M4 12h4M12 12h8M8 10v4M4 18h12M20 18h0M16 16v4" /></Base>
);
export const AwardIcon = (p: IconProps) => (
  <Base {...p}><circle cx="12" cy="9" r="5" /><path d="m8.5 13.5-1.5 7 5-3 5 3-1.5-7" /></Base>
);
export const HomeIcon = (p: IconProps) => (
  <Base {...p}><path d="m3 11 9-7 9 7v9H4v-9z" /></Base>
);
export const DashboardIcon = (p: IconProps) => (
  <Base {...p}><rect x="4" y="4" width="7" height="7" /><rect x="13" y="4" width="7" height="7" /><rect x="4" y="13" width="7" height="7" /><rect x="13" y="13" width="7" height="7" /></Base>
);
export const ChatIcon = (p: IconProps) => (
  <Base {...p}><path d="M4 5h16v11H8l-4 4V5z" /></Base>
);
export const CircuitIcon = (p: IconProps) => (
  <Base {...p}><path d="M3 8h18M3 16h18" /><rect x="6" y="5" width="6" height="6" fill="currentColor" fillOpacity="0.1" /><circle cx="16" cy="8" r="1.5" fill="currentColor" /><circle cx="16" cy="16" r="2.8" /><path d="M16 8v10.8" /></Base>
);
export const CodeIcon = (p: IconProps) => (
  <Base {...p}><path d="m8 7-5 5 5 5M16 7l5 5-5 5M14 4l-4 16" /></Base>
);
export const AlgoIcon = (p: IconProps) => (
  <Base {...p}><circle cx="6" cy="6" r="2.5" /><circle cx="6" cy="18" r="2.5" /><circle cx="18" cy="12" r="2.5" /><path d="M8.5 6H12v6h3.5M8.5 18H12v-6" /></Base>
);
export const FlaskIcon = (p: IconProps) => (
  <Base {...p}><path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4a2 2 0 0 0 1.8-3l-5-9V3" /></Base>
);
export const BookIcon = (p: IconProps) => (
  <Base {...p}><path d="M4 5a2 2 0 0 1 2-2h14v18H6a2 2 0 0 1-2-2V5z" /><path d="M8 7h8M8 11h8" /></Base>
);
export const NotesIcon = (p: IconProps) => (
  <Base {...p}><path d="M6 3h9l4 4v14H6V3z" /><path d="M9 11h6M9 15h6" /></Base>
);
export const OrbitIcon = (p: IconProps) => (
  <Base {...p}><circle cx="12" cy="12" r="7" /><ellipse cx="12" cy="12" rx="10" ry="3.6" /><circle cx="12" cy="12" r="1.4" fill="currentColor" /></Base>
);
export const TrophyIcon = (p: IconProps) => (
  <Base {...p}><path d="M7 4h10v6a5 5 0 0 1-10 0V4zM12 15v5M8 20h8" /></Base>
);
export const ChartIcon = (p: IconProps) => (
  <Base {...p}><path d="M4 20h16M7 16v-5M12 16V7M17 16v-8" /></Base>
);
export const UsersIcon = (p: IconProps) => (
  <Base {...p}><circle cx="9" cy="8" r="3.5" /><path d="M3 19a6 6 0 0 1 12 0M17 8.5a2.5 2.5 0 1 1 0 5M21 19a4.5 4.5 0 0 0-3-4.2" /></Base>
);
export const ActivityIcon = (p: IconProps) => (
  <Base {...p}><path d="M3 12h4l2.5-6 4 12 2.5-6H21" /></Base>
);
export const SupportIcon = (p: IconProps) => (
  <Base {...p}><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="4" /><path d="M5.6 5.6l3.6 3.6M14.8 14.8l3.6 3.6M18.4 5.6l-3.6 3.6M9.2 14.8l-3.6 3.6" /></Base>
);
export const MegaphoneIcon = (p: IconProps) => (
  <Base {...p}><path d="M4 11v2h3l9 5V6l-9 5H4zM18 9a4 4 0 0 1 0 6" /></Base>
);
export const InboxIcon = (p: IconProps) => (
  <Base {...p}><path d="M4 5h16v14H4V5zM4 13h4l2 3h4l2-3h4" /></Base>
);
