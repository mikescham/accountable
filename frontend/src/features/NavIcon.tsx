const paths = [
  <>
    <path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z" />
  </>,
  <>
    <path d="M2 21h20M4 21V4h11v17M15 10h5v11M8 8h3M8 12h3M8 16h3" />
  </>,
  <>
    <path d="M15 20v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M12.5 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M16 3.5a4 4 0 0 1 0 7.5M17 13.5a6 6 0 0 1 5 6" />
  </>,
  <>
    <path d="M3 6h18v14H3zM9 6V3h6v3M3 11q9 4 18 0M12 12v3" />
  </>,
  <>
    <path d="M3 4h4v16H3zM10 4h4v10h-4zM17 4h4v13h-4z" />
  </>,
];

export function NavIcon({ index }: { index: number }) {
  return (
    <svg
      aria-hidden="true"
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[index]}
    </svg>
  );
}
