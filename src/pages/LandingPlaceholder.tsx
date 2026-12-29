/**
 * Temporary empty near-black destination screen shown after the opening loader.
 * Replace this component with the MuseLab landing page when ready.
 */
export function LandingPlaceholder() {
  return (
    <main
      aria-label="MuseLab"
      style={{
        minHeight: '100dvh',
        width: '100%',
        backgroundColor: '#080808'
      }}
    />
  );
}

export default LandingPlaceholder;
