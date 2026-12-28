"use client";
import AuthSlab, { type AuthPane } from "./AuthSlab";
import GoogleSignIn, { ProviderButton } from "./GoogleSignIn";

const providers = <div className="bw-auth-providers">
  <ProviderButton provider="microsoft" />
  <GoogleSignIn outlined />
</div>;

const signInPane: AuthPane = {
  title: "Hello again!",
  description: "Welcome back, you’ve been missed! Use the account you set up with, or the email your team invited.",
  body: <>
    <p className="bw-auth-divider">Continue with</p>
    {providers}
    <p className="bw-slab-note">Need access? Ask your workspace owner for an invitation.</p>
  </>,
};

/** Staff sign-in (/sign-in) and business setup (/signup) share one card and switch in place. */
export default function StaffSignIn({ initial }: { initial: "signIn" | "create" }) {
  const createPane: AuthPane = {
    title: "Set up your workspace",
    description: "Open the setup link BridgeWay sent to your email or phone.",
    body: <a className="bw-slab-button bw-slab-button-primary" href="/contact#walkthrough">Request a setup link</a>,
  };
  return <AuthSlab label={initial === "create" ? "Business signup" : "Staff sign in"} wide={initial === "create"}
    modes={{ initial, signIn: signInPane, create: createPane }} />;
}
