import Image from "next/image";

export function Bodh({ pose = "welcome", size = 96 }: { pose?: "welcome" | "listen" | "guide" | "tinker" | "celebrate"; size?: number }) {
  return <Image className="bodh" src={`/art/bodh/bodh-${pose}-512.webp`} alt="" width={size} height={size} unoptimized />;
}
