import '@fontsource-variable/inter/index.css'
import './style.css'
import { Toaster } from 'sonner'
export const metadata = {
  title: 'Журнал Забегов',
  description: 'История выступлений и спортивная аналитика',
}
export const viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <body>
        {children}
        <Toaster
          position="top-center"
          toastOptions={{ style: { fontFamily: 'inherit' } }}
        />
      </body>
    </html>
  )
}
