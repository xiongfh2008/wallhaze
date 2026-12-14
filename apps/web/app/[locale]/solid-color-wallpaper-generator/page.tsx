import ColorWallpaperPage, { colorMetadata, type ColorPageProps } from "@/components/ColorWallpaperPage";

export function generateMetadata(props: ColorPageProps) {
  return colorMetadata(props, "solid");
}
export default function Page(props: ColorPageProps) {
  return <ColorWallpaperPage {...props} mode="solid" />;
}
