import { Link } from 'react-router-dom';
import { languageOf } from '../../../translations/languages';
import { TRANSLATION_LOG_TEST_IDS as IDS } from './testIds';
import type { TranslationLogTalkRow } from './types';

const languageNames = (codes: string[]) =>
  codes.map((code) => languageOf(code)?.name ?? code).join(', ');

// The logged talks, newest first as the server sends them. Talk links to the talk page (D12).
export function TalksList({ talks }: { talks: TranslationLogTalkRow[] }) {
  return (
    <div className="panel overflow-x-auto">
      <table data-testid={IDS.table} className="w-full text-left text-meta">
        <thead className="text-ink-muted">
          <tr>
            <th scope="col" className="px-4 py-2 font-medium">
              Talk
            </th>
            <th scope="col" className="px-4 py-2 font-medium">
              Started
            </th>
            <th scope="col" className="px-4 py-2 font-medium">
              Languages
            </th>
            <th scope="col" className="px-4 py-2 text-right font-medium">
              Lines
            </th>
          </tr>
        </thead>
        <tbody>
          {talks.map((talk) => (
            <tr key={talk.runId} data-testid={IDS.row} className="border-t border-edge">
              <td className="px-4 py-2">
                <Link
                  data-testid={IDS.talkLink}
                  to={`/admin/translations/log/${talk.runId}`}
                  className="font-semibold text-accent hover:underline"
                >
                  {talk.deckTitle}
                </Link>
              </td>
              <td className="px-4 py-2 text-ink">{talk.started}</td>
              <td className="px-4 py-2 text-ink">{languageNames(talk.languages)}</td>
              <td className="px-4 py-2 text-right text-ink">{talk.lines}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
