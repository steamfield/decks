/**
 * The Mermaid configuration a slide diagram renders with: no auto-start, strict security, no
 * error diagram in the page, and the `base` theme filled from the deck's diagram theme.
 */
import type { MermaidConfig } from "mermaid";
import type { DiagramTheme } from "./diagram-theme";

/** Mermaid's settings for one render, its theme variables taken from `theme`. */
export function mermaidConfig(theme: DiagramTheme): MermaidConfig {
  return {
    startOnLoad: false,
    securityLevel: "strict",
    suppressErrorRendering: true,
    theme: "base",
    look: "classic",
    fontFamily: theme.fontFamily,
    // The slide scales the SVG; Mermaid's own max-width would stop it growing past its layout size.
    flowchart: { useMaxWidth: false },
    sequence: { useMaxWidth: false },
    themeVariables: {
      fontFamily: theme.fontFamily,
      primaryColor: theme.nodeFill,
      primaryBorderColor: theme.nodeStroke,
      primaryTextColor: theme.text,
      secondaryColor: theme.groupFill,
      tertiaryColor: theme.groupFill,
      textColor: theme.text,
      titleColor: theme.text,
      lineColor: theme.line,
      mainBkg: theme.nodeFill,
      nodeBorder: theme.nodeStroke,
      nodeTextColor: theme.text,
      clusterBkg: theme.groupFill,
      clusterBorder: theme.nodeStroke,
      edgeLabelBackground: theme.labelFill,
      actorBkg: theme.nodeFill,
      actorBorder: theme.nodeStroke,
      actorTextColor: theme.text,
      actorLineColor: theme.line,
      signalColor: theme.line,
      signalTextColor: theme.text,
      labelBoxBkgColor: theme.groupFill,
      labelBoxBorderColor: theme.nodeStroke,
      labelTextColor: theme.text,
      loopTextColor: theme.text,
      noteBkgColor: theme.noteFill,
      noteBorderColor: theme.nodeStroke,
      noteTextColor: theme.text,
      activationBkgColor: theme.groupFill,
      activationBorderColor: theme.nodeStroke,
      sequenceNumberColor: theme.text,
    },
  };
}
