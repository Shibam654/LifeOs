import React from 'react';
import ribbonImg from '../../../assets/onboarding-ribbon-silver.jpg';
import { Button } from '../components/Button';
import { useLifeOS } from '../hooks/useLifeOSStore';

export const OnboardingPage: React.FC = () => {
  const { setRoute, updateSettings } = useLifeOS();

  const enterWorkspace = async () => {
    await updateSettings({ onboardingCompleted: true });
    setRoute('dashboard');
  };

  return (
    <div className="min-h-screen bg-background relative overflow-hidden flex flex-col justify-between">
      {/* Ambient Purple Lighting */}
      <div className="pointer-events-none absolute -top-40 -left-32 w-[560px] h-[560px] rounded-full bg-primary-container opacity-50 blur-3xl animate-ambient" />
      <div className="pointer-events-none absolute -bottom-48 left-1/3 w-[680px] h-[420px] rounded-full bg-primary opacity-25 blur-3xl animate-ambient" />

      {/* Top Desktop Step Indicator & Brand */}
      <header className="relative z-10 flex items-center justify-between px-12 pt-8">
        <div className="flex items-center gap-3">
          <span className="w-3 h-3 rounded-full bg-primary shadow-[0_0_14px_rgba(115,46,228,0.8)]" />
          <span className="font-headline text-headline-sm text-on-background">LifeOS</span>
        </div>
        <div className="flex items-center gap-2 w-64" aria-label="Onboarding progress">
          <span className="h-1 flex-1 rounded-full bg-inverse-surface" />
          <span className="h-1 flex-1 rounded-full bg-outline" />
          <span className="h-1 flex-1 rounded-full bg-outline" />
          <span className="h-1 flex-1 rounded-full bg-outline" />
        </div>
        <button
          type="button"
          onClick={enterWorkspace}
          className="text-label-lg font-label text-on-surface-muted hover:text-on-surface transition-colors duration-state-change"
        >
          Skip intro
        </button>
      </header>

      {/* Main Split Content */}
      <main className="relative z-10 flex-1 grid grid-cols-12 items-center px-12 py-8 gap-12 max-w-[1360px] w-full mx-auto">
        {/* Left: Typography & CTA */}
        <section className="col-span-6 flex flex-col items-start gap-8 animate-enter">
          <div className="flex flex-col gap-4">
            <h1 className="font-display text-display-lg text-on-background text-balance">
              Think Less.
              <br />
              Do More.
            </h1>
            <p className="font-body text-body-lg text-on-surface-muted max-w-md text-pretty">
              AI-powered planning that keeps you focused.
            </p>
          </div>

          <div className="flex flex-col items-start gap-4 w-full max-w-sm">
            <Button variant="primary-cta" onClick={enterWorkspace}>
              <span className="font-label text-label-lg">Get Started</span>
            </Button>

            <p className="w-full text-center font-body text-body-sm text-on-surface-muted">
              <span>Already have an account?</span>
              <button
                type="button"
                onClick={enterWorkspace}
                className="text-primary-bright hover:underline ml-1"
              >
                Sign In
              </button>
            </p>
          </div>
        </section>

        {/* Right: Glossy 3D Abstract Silver & Purple Ribbon Visual */}
        <section className="col-span-6 flex items-center justify-center animate-enter-delay">
          <div className="relative w-full max-w-[540px] aspect-square rounded-xl overflow-hidden border border-outline bg-background shadow-[0_0_60px_rgba(115,46,228,0.22)]">
            <img
              src={ribbonImg}
              alt="LifeOS 3D Metallic Silver and Purple Glow Ribbon"
              className="w-full h-full object-cover animate-ribbon"
            />
          </div>
        </section>
      </main>

      {/* Subtle Bottom Desktop Bar */}
      <footer className="relative z-10 flex items-center justify-between px-12 pb-6 text-on-surface-muted">
        <span className="font-mono text-mono-sm">LifeOS Desktop · v2.4</span>
        <span className="font-label text-label-md">Obsidian Violet Workspace</span>
      </footer>
    </div>
  );
};
