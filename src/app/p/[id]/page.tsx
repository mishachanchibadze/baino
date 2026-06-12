import { Header } from "@/components/Header";
import { ProfileView } from "@/components/ProfileView";
import { pubkeyFromParam } from "@/lib/nostr/nip19";

export default async function ProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const pubkey = pubkeyFromParam(decodeURIComponent(id));

  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-2xl flex-1 border-x border-border">
        {pubkey ? (
          <ProfileView pubkey={pubkey} />
        ) : (
          <p className="p-8 text-center text-sm text-muted">
            That doesn&apos;t look like a valid profile.
          </p>
        )}
      </main>
    </>
  );
}
