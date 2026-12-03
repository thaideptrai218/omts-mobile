import { describe, expect, it } from "vitest";

import { classifyCageError } from "@/features/sales/utils/cageWriteError";
import { ApiError, NetworkError, TimeoutError } from "@/services/errors";

describe("classifyCageError", () => {
  it("treats a lost connection or a timeout as uncertain", () => {
    expect(classifyCageError(new NetworkError())).toMatchObject({ uncertain: true, numberRejected: false });
    expect(classifyCageError(new TimeoutError())).toMatchObject({ uncertain: true, numberRejected: false });
  });

  it("treats a server error as uncertain", () => {
    expect(classifyCageError(new ApiError(500, "UNEXPECTED_ERROR", "x"))).toMatchObject({ uncertain: true });
  });

  it("detects a 404 as the cage being gone", () => {
    expect(classifyCageError(new ApiError(404, "NOT_FOUND", "x"))).toMatchObject({ notFound: true, uncertain: false });
    expect(classifyCageError(new ApiError(409, "MSG61", "x"))).toMatchObject({ notFound: false });
  });

  it("treats a clear rejection as certain, and a 409 as a sheet to read again", () => {
    expect(classifyCageError(new ApiError(409, "MSG61", "x"))).toMatchObject({ uncertain: false, numberRejected: false, refused: true });
    expect(classifyCageError(new ApiError(400, "MSG01", "x"))).toMatchObject({ refused: false });
    expect(classifyCageError(new NetworkError())).toMatchObject({ refused: false });
  });

  it("detects a rejected cage number (400, field Number) but not other fields", () => {
    expect(classifyCageError(new ApiError(400, "MSG01", "x", { field: "Number" }))).toMatchObject({ numberRejected: true, uncertain: false });
    expect(classifyCageError(new ApiError(400, "MSG01", "x", { field: "Cages" }))).toMatchObject({ numberRejected: false });
  });
});
