import { Header } from "@/components/Header";
import { WelcomeHero } from "@/components/WelcomeHero";
import { Composer } from "@/components/Composer";
import { Feed } from "@/components/Feed";

export default function Home() {
  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-2xl flex-1 border-x border-border">
        <WelcomeHero />
        <Composer />
        <Feed />
      </main>
    </>
  );
}
