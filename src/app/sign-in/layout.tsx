import Link from "next/link";
import "../admin/admin.css";

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="wp-admin login-page">
      <div id="login">
        <h1>
          <Link href="/" aria-label="Indoor Gardening Pro">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/icon.png" alt="" />
            Indoor Gardening Pro
          </Link>
        </h1>
        {children}
        <p id="backtoblog">
          <Link href="/">← Go to Indoor Gardening Pro</Link>
        </p>
      </div>
    </div>
  );
}
