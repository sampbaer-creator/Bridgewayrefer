"use client";
import AuthSlab, { type AuthPane } from "./AuthSlab";
import GoogleSignIn, { ProviderButton } from "./GoogleSignIn";
import SignupForm from "./SignupForm";

const providers = <div className="bw-auth-providers">
  <ProviderButton provider="microsoft" />
  <GoogleSignIn outlined />
</div>;

const signInPane: AuthPane = {
  title: "Sign in to your referral inbox.",
  description: "Use the work email your team invited.",
  body: <>
    {providers}
    <p className="bw-slab-note">No access yet? Ask your office admin to invite you. New business? Choose “Create account” above.</p>
  </>,
};

/** Staff sign-in (/sign-in) and business setup (/signup) share one slab and switch in place. */
export default function StaffSignIn({ initial }: { initial: "signIn" | "create" }) {
  const createPane: AuthPane = initial === "create"
    ? { title: "Create your account.", body: <SignupForm embedded />, progress: { value: 2, label: "Plan selected. Sign in with Microsoft or Google to create your workspace." } }
    : {
      title: "Create your account.",
      description: "New to BridgeWay? Book a 20-minute walkthrough and we'll set up your cards and partners with you.",
      body: <>
        <a className="bw-slab-button bw-slab-button-primary" href="/#walkthrough">Book a walkthrough</a>
        <p className="bw-slab-note">Already have a setup link from BridgeWay? Open it to choose your plan and sign in.</p>
      </>,
      progress: { value: 2, label: "New here? Book a walkthrough to get started." },
    };
  return <AuthSlab label={initial === "create" ? "Business signup" : "Staff sign in"} wide={initial === "create"}
    modes={{ initial, signIn: signInPane, create: createPane }} />;
}
