import FlipClock from "@/components/Clock/FlipClock";
import Content from "@/components/Content";

export default function Home() {
  return (
    <Content>
      <main className="home-clock flex h-full w-full flex-col items-center justify-center">
        <h1 className="sr-only">时钟</h1>
        <FlipClock />
      </main>
    </Content>
  );
}
