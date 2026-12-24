/** Her yanlışta bir parçasını kaybeden kardan adam. wrong: 0-6 */
const PARTS = [
  <g key="hat">
    <path d="M72 44h56v8H72zM82 12h36v34H82z" fill="#35060f" />
    <path d="M82 36h36v8H82z" fill="#c4122f" />
  </g>,
  <g key="scarf">
    <path d="M76 88q24 12 48 0v11q-24 12-48 0z" fill="#c4122f" />
    <path d="M108 97l14 34-13 4-9-36z" fill="#9d0b24" />
  </g>,
  <path
    key="arms"
    d="M66 118L30 92m12 9l-2-15M134 118l36-26m-12 9l2-15"
    stroke="#7a4a1e"
    strokeWidth="6"
    strokeLinecap="round"
    fill="none"
  />,
  <g key="face">
    <circle cx="90" cy="66" r="4" fill="#35060f" />
    <circle cx="110" cy="66" r="4" fill="#35060f" />
    <path d="M100 71l26 7-26 5z" fill="#ff8a1f" />
  </g>,
  <g key="head">
    <circle cx="100" cy="70" r="28" fill="#fff" />
    <path d="M120 51a28 28 0 0 1-34 43 34 34 0 0 0 34-43z" fill="#d5ecf7" />
  </g>,
  <g key="body">
    <circle cx="100" cy="142" r="47" fill="#fff" />
    <path d="M134 110a47 47 0 0 1-62 69 56 56 0 0 0 62-69z" fill="#d5ecf7" />
    <circle cx="100" cy="124" r="4" fill="#35060f" />
    <circle cx="100" cy="142" r="4" fill="#35060f" />
  </g>,
]

export const MAX_WRONG = PARTS.length

export const Snowman = ({ wrong, icon }: { wrong: number; icon?: boolean }) => (
  <svg
    className={icon ? undefined : 'snow'}
    viewBox="0 0 200 206"
    {...(icon
      ? { width: 92, height: 92, 'aria-hidden': true }
      : { role: 'img', 'aria-label': `Kardan adam, ${MAX_WRONG - wrong} parça kaldı` })}
  >
    <ellipse cx="100" cy="188" rx={44 + wrong * 8} ry={8 + wrong * 1.4} fill="#3f9fc9" />
    <ellipse cx="92" cy="185" rx={28 + wrong * 6} ry={3 + wrong} fill="#c9eefb" />
    {PARTS.slice(wrong).reverse()}
  </svg>
)
