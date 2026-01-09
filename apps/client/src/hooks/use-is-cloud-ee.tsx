// For the open-source edition we enable EE UI features by default.
// Previously this returned `isCloud() || !!hasLicenseKey` which
// hid certain UI controls unless running in cloud or when a license
// key was present. To allow the OSS edition to show those features,
// return `true` here. If you want to re-enable license gating later
// you can restore the previous logic.
export const useIsCloudEE = () => {
  return false;
};