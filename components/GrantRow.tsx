import type { Grant } from "@/lib/api";
import { fallbackTokenMetadata, getTokenMetadata } from "@/lib/token";
import { GrantProgress } from "@/components/GrantProgress";
import { GrantRowView } from "./GrantRowView";

/**
 * Resolves token metadata for a grant and renders {@link GrantRowView}.
 *
 * @param props.grant - Grant to display.
 */
export async function GrantRow({ grant }: { grant: Grant }) {
  // Degrade to env defaults rather than let a token read error throw out of this
  // server component and blank the whole grants list.
  const token = await getTokenMetadata(grant.token).catch(() => fallbackTokenMetadata());
  return (
    <>
      <GrantRowView grant={grant} token={token} />
      <GrantProgress grant={grant} token={token} className="mt-4" />
    </>
  );
}
