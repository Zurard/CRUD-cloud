import { NextResponse } from "next/server";
import { getShowById } from "@/lib/queries";
import { toShowDetailsApi } from "@/lib/serializers";

type Params = {
  params: Promise<{ showId: string }>;
};

export async function GET(_request: Request, { params }: Params) {
  const { showId } = await params;
  const show = await getShowById(showId);

  if (!show) {
    return NextResponse.json({ message: "Show not found" }, { status: 404 });
  }

  return NextResponse.json(toShowDetailsApi(show));
}
