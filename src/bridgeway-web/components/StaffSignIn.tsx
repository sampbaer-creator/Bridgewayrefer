"use client";
import AuthSlab, { type AuthPane } from "./AuthSlab";
import GoogleSignIn, { ProviderButton } from "./GoogleSignIn";
import SignupForm from "./SignupForm";

const providers = <div className="bw-auth-providers">
  <ProviderButton provider="microsoft" />
  <GoogleSignIn outlined />
</div>;

const signInPane: AuthPane = {
  title: "Welcome back.",
  description: "Sign in with the email address invited to your workspace.",
  body: <>
    {providers}
    <p className="bw-slab-note">Need access? Ask your workspace owner for an invitation.</p>
  </>,
};

/** Staff sign-in (/sign-in) and business setup (/signup) share one slab and switch in place. */
export default function StaffSignIn({ initial }: { initial: "signIn" | "create" }) {
  const createPane: AuthPane = initial === "create"
    ? { title: "Create your account.", body: <SignupForm embedded />, progress: { value: 2, label: "Plan chosen. Sign in to continue." } }
    : {
      title: "Create your account.",
      description: "New businesses start with a short walkthrough so BridgeWay can set up your cards and partners.",
      body: <>
        <a className="bw-slab-button bw-slab-button-primary" href="/#walkthrough">Book a walkthrough</a>
        <p className="bw-slab-note">Already have a setup link from BridgeWay? Open it to choose your plan and sign in.</p>
      </>,
      progress: { value: 2, label: "Step 1 of 4: book a walkthrough." },
    };
  return <AuthSlab label={initial === "create" ? "Business signup" : "Staff sign in"} wide={initial === "create"}
    modes={{ initial, signIn: signInPane, create: createPane }} />;
}
