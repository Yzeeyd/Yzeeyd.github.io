import { analyticsPath, deviceClass, referrerHost, trackingAllowed } from './analytics';

describe('privacy-preserving analytics helpers', () => {
  it('strips query strings, fragments and the base path', () => {
    expect(analyticsPath('/repo/projects/x?utm=1#top', '/repo/')).toBe('/projects/x');
    expect(analyticsPath('//a//b', '/')).toBe('/a/b');
  });
  it('keeps only the referrer host, never the full URL', () => {
    expect(referrerHost('https://www.linkedin.com/in/someone?trk=abc')).toBe('www.linkedin.com');
    expect(referrerHost('')).toBeNull();
  });
  it('classifies devices by width only', () => {
    expect(deviceClass(390)).toBe('mobile');
    expect(deviceClass(800)).toBe('tablet');
    expect(deviceClass(1440)).toBe('desktop');
  });
  it('respects the opt-out and automated browsers', () => {
    expect(trackingAllowed(true)).toBe(false);
  });
});
