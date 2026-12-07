/** Shared scenic background behind the login, registration, and reset forms. */
export function AuthBackground() {
  return (
    <div aria-hidden="true" className="absolute inset-0 -z-10 overflow-hidden bg-sky-100">
      <img
        src="/Images/auth.png"
        alt=""
        className="h-full w-full object-cover object-center"
      />
    </div>
  )
}
