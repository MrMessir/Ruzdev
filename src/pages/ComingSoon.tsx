import { LinkButton } from "../components/Button";
import { Icon, type IconName } from "../components/Icons";
import { Badge } from "../components/ui";
import { usePageTitle } from "../lib/usePageTitle";

interface Props {
  title: string;
  icon: IconName;
  lead: string;
  planned: string[];
  note?: string;
}

export function ComingSoon({ title, icon, lead, planned, note }: Props) {
  usePageTitle(title);
  return (
    <div className="max-w-2xl">
      <p className="text-xs font-semibold uppercase tracking-[.14em] text-lime-active">RUZDEV / Раздел</p>
      <span className="mt-4 flex size-11 items-center justify-center border border-line bg-raise text-lime-active">
        <Icon name={icon} size={28} />
      </span>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <h1 className="heading text-2xl sm:text-3xl">{title}</h1>
        <Badge>В разработке</Badge>
      </div>
      <p className="mt-4 max-w-xl text-sm leading-relaxed text-mist">{lead}</p>
      <h2 className="mt-8 text-base font-semibold">Что планируется</h2>
      <ul className="mt-3 divide-y divide-line border-y border-line">
        {planned.map((p) => (
          <li key={p} className="flex gap-3 py-3 text-sm text-mist">
            <span className="mt-2 size-1.5 shrink-0 bg-lime-active" aria-hidden="true" />
            {p}
          </li>
        ))}
      </ul>
      {note && <p className="mt-5 border-l-2 border-l-forest pl-3 text-sm text-mist">{note}</p>}
      <div className="mt-7">
        <LinkButton to="/app" variant="secondary">
          Вернуться на главный экран
        </LinkButton>
      </div>
    </div>
  );
}

export const contestsPage = (
  <ComingSoon
    title="Соревнования"
    icon="trophy"
    lead="Контесты на время, где все участники решают один набор задач. Раздел ещё не открыт."
    planned={["Соревнования с ограниченным временем", "Общий набор задач для всех участников", "Итоги соревнования после его завершения"]}
  />
);

export const freelancePage = (
  <ComingSoon
    title="Fake Freelance"
    icon="briefcase"
    lead="Учебная симуляция фриланса: вымышленные заказы с техническим заданием, чтобы потренироваться работать по требованиям."
    planned={["Вымышленные заказы с ТЗ и критериями приёмки", "Сдача работы и обратная связь", "Готовые проекты в вашем портфолио"]}
    note="Это тренажёр. Заказы вымышленные, оплата не предусмотрена."
  />
);
