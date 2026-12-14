import Result from "./Result";

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ t?: string }> }) {
  return <Result id={(await params).id} token={String((await searchParams).t ?? "")} />;
}
