import Link from "next/link";
import { Empty, PageHeading } from "@/components/ui";
export default function NotFound() {
  return <div className="wrap page"><PageHeading title="Page unavailable" /><Empty action={<Link href="/catalog" className="button primary">Shop all gear</Link>}>We couldn&apos;t find this page.</Empty></div>;
}

