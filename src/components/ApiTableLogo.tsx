export function ApiTableLogo({ size = 26 }: { readonly size?: number }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 72 72"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M0,54c0,9.9,8.1,18,18,18h36c9.9,0,18-8.1,18-18V18c0-9.9-8.1-18-18-18H18C8.1,0,0,8.1,0,18V54z"
        fill="#7b67ee"
      />
      <path
        d="M48,54c-3.3,0-6-2.7-6-6s2.7-6,6-6s6,2.7,6,6S51.3,54,48,54z"
        fill="#ffffff"
      />
      <path
        d="M42,30L30,42L18,54V42V30V18h12v12l12-12h12L42,30z"
        fill="#ffffff"
      />
    </svg>
  );
}
