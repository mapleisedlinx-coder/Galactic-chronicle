
// Cargo traffic beyond the hangar mouth.
export function OpeningSky({ paused }: { paused: boolean }) {
  return (
    <span className="sl-sky" data-paused={paused} aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <svg key={i} viewBox="0 0 200 48" fill="none">
          <path d="M3 23H106M14 30H111" stroke="#ffdf9c" opacity=".5"/>
          <path fill="#101925" stroke="#de9954" d="M99 18H124L130 10H147L155 17H178L199 28 185 34H134L123 29 99 32Z"/>
          <path d="M104 19L126 22 128 27 104 30ZM135 12H145L152 18H135ZM159 20H173L181 25H159Z" fill="#c98b52"/>
          <path d="M135 28H176M135 31H168M185 28H192" stroke="#ffdfab" strokeWidth="1.5"/>
          <path d="M100 21V29" stroke="#aef3ff" strokeWidth="4"/>
        </svg>
      ))}
    </span>
  );
}
