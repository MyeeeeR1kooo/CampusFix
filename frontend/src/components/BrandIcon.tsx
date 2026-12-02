/** CampusFix's flower-topped hammer, drawn as scalable line art. */
export function BrandIcon() {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <g transform="rotate(-12 20 23)">
        {/* Rounded hammer head and a small, open claw. */}
        <path d="M8 17h17c4 0 7 3 8 6l-6-2-3 3H8a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2Z" />
        <path d="M11 17v7M17 24v10a2.5 2.5 0 0 0 5 0V24" />
        {/* A five-petal flower growing from the top of the hammer. */}
        <path d="M21 17v-4" />
        <path d="M21 5c-2-3-5-1-4 2-4 0-4 4-1 5-1 3 3 5 5 2 2 3 6 1 5-2 3-1 3-5-1-5 1-3-2-5-4-2Z" />
        <circle cx="21" cy="9.5" r="1.5" />
      </g>
    </svg>
  );
}
