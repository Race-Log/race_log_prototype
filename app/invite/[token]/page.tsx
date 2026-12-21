import Journal from '@/components/journal'
export default async function Page({
  params,
}: {
  params: Promise<{ token: string }>
}) {
  return <Journal token={(await params).token} />
}
