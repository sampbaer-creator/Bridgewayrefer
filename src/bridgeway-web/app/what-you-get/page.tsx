import { pageMetadata, breadcrumbJsonLd } from "../../lib/seo";
import JsonLd from "../../components/JsonLd";
import WhatYouGet from "../../components/WhatYouGet";

export const metadata = pageMetadata(
  "See the Referral Dashboard and Custom NFC Cards",
  "Preview the BridgeWay referral dashboard with sample data, and see NFC referral cards in metal, wood or plastic with your business logo.",
  "/what-you-get",
);

export default function Page() {
  return <>
    <JsonLd data={breadcrumbJsonLd([["What you get", "/what-you-get"]])} />
    <WhatYouGet />
  </>;
}
