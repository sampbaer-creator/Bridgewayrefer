import Image from "next/image";

export default function EditorialPhoto({ src, alt }: { src: string; alt: string }) {
  return (
    <Image
      className="bw-editorial-photo"
      src={src}
      alt={alt}
      title={alt}
      width={1440}
      height={720}
      sizes="(max-width: 880px) 90vw, 832px"
    />
  );
}
