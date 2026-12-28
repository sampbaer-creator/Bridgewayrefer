import { walkthroughVideo } from "../lib/walkthrough-video";

/** Nothing but the still image loads until someone presses play. */
export default function WalkthroughVideo({ className, autoPlay = false }: { className?: string; autoPlay?: boolean }) {
  return <video className={className} controls playsInline autoPlay={autoPlay} preload="none" poster={walkthroughVideo.poster}
    width={1280} height={720} aria-label="BridgeWay Refer walkthrough, 90 seconds">
    <source src={walkthroughVideo.src} type="video/mp4" />
    <track kind="captions" src={walkthroughVideo.captions} srcLang="en" label="English" />
  </video>;
}
