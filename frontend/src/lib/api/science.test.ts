import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));

vi.mock("./client", () => ({ apiClient: { get, post } }));

import { archiveCutoutWidth, scienceApi } from "./science";

describe("archiveCutoutWidth", () => {
  it("clamps to the cutout sizes the archive accepts", () => {
    expect(archiveCutoutWidth(0.001)).toBe(0.02);
    expect(archiveCutoutWidth(0.05)).toBe(0.05);
    expect(archiveCutoutWidth(1)).toBe(0.2);
  });
});

describe("scienceApi.targets", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    get.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("retries a request that never reached the service", async () => {
    get.mockRejectedValueOnce({ message: "Cannot reach backend" }).mockResolvedValueOnce({ targets: [] });
    const pending = scienceApi.targets();
    await vi.advanceTimersByTimeAsync(3_000);
    await expect(pending).resolves.toEqual({ targets: [] });
    expect(get).toHaveBeenCalledTimes(2);
  });

  it("does not retry a client error", async () => {
    get.mockRejectedValueOnce({ status: 404, message: "not found" });
    await expect(scienceApi.targets()).rejects.toMatchObject({ status: 404 });
    expect(get).toHaveBeenCalledTimes(1);
  });

  it("gives up once the deadline is reached", async () => {
    get.mockRejectedValue({ message: "Cannot reach backend" });
    const pending = scienceApi.targets();
    const settled = expect(pending).rejects.toMatchObject({ message: "Cannot reach backend" });
    await vi.advanceTimersByTimeAsync(90_000);
    await settled;
  });
});

describe("scienceApi.astrometry", () => {
  it("uses the long image-processing timeout", async () => {
    post.mockResolvedValueOnce({});
    await scienceApi.astrometry("wise-0855", { ra: 269.45, dec: 4.7, fov: 0.05 }, ["a", "b"],
      new AbortController().signal);
    expect(post).toHaveBeenCalledWith("/api/astrometry", expect.anything(),
      expect.objectContaining({ timeout: 55_000 }));
  });
});
