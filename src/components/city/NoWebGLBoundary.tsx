import { Component, type ReactNode } from "react";

/**
 * The 3D city needs WebGL. Screenshot tools and some locked-down browsers have
 * none, and the scene throws while starting. Catch that here so only the city
 * is replaced by a note, instead of the whole page showing "Something broke".
 */
export class NoWebGLBoundary extends Component<{ children: ReactNode; fallback?: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return this.props.fallback ?? <div className="city-noglobe">The 3D city can't be shown in this browser.</div>;
  }
}
