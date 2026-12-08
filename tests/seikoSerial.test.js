import { describe, expect, it } from "vitest";
import { calibreFrom, decodeSerial } from "@/lib/seikoSerial";

const now = new Date("2026-12-08T12:00:00Z");

describe("decodeSerial", () => {
  it("reads the year digit and month", () => {
    const result = decodeSerial("641234", { now });
    expect(result.monthName).toBe("April");
    expect(result.years).toEqual([2026, 2016, 2006, 1996, 1986, 1976, 1966]);
  });

  it("reads O, N and D as October to December", () => {
    expect(decodeSerial("6O1234", { now }).month).toBe(10);
    expect(decodeSerial("6N1234", { now }).month).toBe(11);
    expect(decodeSerial("6d1234", { now }).month).toBe(12);
  });

  it("narrows the decade with the calibre", () => {
    expect(decodeSerial("641234", { reference: "6309-7040", now }).years).toEqual([1986, 1976]);
    expect(decodeSerial("8N0123", { reference: "SKX007", now }).years).toEqual([2018, 2008, 1998]);
    expect(decodeSerial("2D0001", { reference: "6105-8110", now }).years).toEqual([1972]);
  });

  it("finds no year when the serial and calibre disagree", () => {
    expect(decodeSerial("505555", { reference: "7002-7000", now }).years).toEqual([1995]);
    expect(decodeSerial("005555", { reference: "6217-8000", now }).years).toEqual([]);
  });

  it("leaves out months still to come this year", () => {
    expect(decodeSerial("6D0000", { now }).years[0]).toBe(2026);
    expect(decodeSerial("701234", { now }).years[0]).toBe(2017);
  });

  it("rejects things that aren't serials", () => {
    expect(decodeSerial("", { now }).error).toBeTruthy();
    expect(decodeSerial("SKX007", { now }).error).toBeTruthy();
    expect(decodeSerial("6X1234", { now }).error).toBeTruthy();
  });
});

describe("calibreFrom", () => {
  it("reads caseback references, bare calibres and models", () => {
    expect(calibreFrom("6309-7040")).toBe("6309");
    expect(calibreFrom("7s26-0020")).toBe("7S26");
    expect(calibreFrom("4R36")).toBe("4R36");
    expect(calibreFrom("SRPD55K1")).toBe("4R36");
    expect(calibreFrom("1234-5678")).toBeNull();
    expect(calibreFrom("")).toBeNull();
  });
});
