import { LinkButton } from "../components/Button";
import { Logo } from "../components/Logo";
import { usePageTitle } from "../lib/usePageTitle";

export default function NotFound() {
  usePageTitle("Страница не найдена");
  return (
    <div className="flex min-h-dvh flex-col bg-coal px-5 py-6 sm:px-10">
      <Logo />
      <main className="flex flex-1 flex-col items-start justify-center">
        <p className="font-mono text-5xl text-lime-active sm:text-7xl">404</p>
        <h1 className="heading mt-6 text-2xl font-bold">Такой страницы нет</h1>
        <p className="mt-3 max-w-md text-mist">Возможно, ссылка устарела или в адресе опечатка.</p>
        <div className="mt-8">
          <LinkButton to="/">На главную</LinkButton>
        </div>
      </main>
    </div>
  );
}
