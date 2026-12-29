import DemoPresenter from "../../../components/DemoPresenter";
import StaffDashboard from "../../../components/StaffDashboard";

/** The real staff dashboard on sample data. lib/demo-api.ts answers its requests in the browser. */
export default function DemoPage() {
  return <>
    <DemoPresenter />
    <StaffDashboard demo />
  </>;
}
