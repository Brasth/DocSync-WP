import { createElement } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

const TEXT_DOMAIN = 'brasth-document-sync-for-google-docs';

const Sk = ({ width, height }: { width: string; height: string }): JSX.Element => (
  <span className="dsd-sk" style={{ width, height }} />
);

const rows = [0, 1, 2, 3, 4, 5];

/**
 * Loading board: skeleton blocks at the board's declared sizes inside the same card
 * and table frame as the loaded page, so data arrives without a column reflow. The
 * pulse runs only when the visitor has not asked for reduced motion.
 */
export const SourcesLoadingRows = ({ phone = false }: { phone?: boolean }): JSX.Element => {
  if (phone) {
    return (
      <div aria-busy="true" aria-label={__('Loading sources', TEXT_DOMAIN)} className="dsd-stack" role="region">
        <section className="dsd-card dsd-health">
          <div className="dsd-phone-stats">
            {[0, 1, 2].map((index) => <div key={index}><Sk height="24px" width="36px" /><div style={{ height: '6px' }} /><Sk height="8px" width="70px" /></div>)}
          </div>
          <Sk height="6px" width="100%" />
        </section>
        <section className="dsd-card dsd-phone-list">
          {rows.slice(0, 5).map((index) => (
            <div className="dsd-phone-row" key={index}>
              <span><Sk height="12px" width="60%" /><div style={{ height: '6px' }} /><Sk height="8px" width="35%" /></span>
              <Sk height="20px" width="70px" />
            </div>
          ))}
        </section>
        <p className="dsd-footnote" role="status">{__('Loading your sources…', TEXT_DOMAIN)}</p>
      </div>
    );
  }

  return (
    <div className="dsd-stack">
      <section aria-busy="true" aria-label={__('Loading sources', TEXT_DOMAIN)} className="dsd-card dsd-health">
        <div className="dsd-stats">
          {[0, 1, 2, 3].map((index) => (
            <div key={index}><Sk height="26px" width="44px" /><div style={{ height: '8px' }} /><Sk height="8px" width="80px" /></div>
          ))}
        </div>
        <Sk height="8px" width="100%" />
      </section>
      <section aria-hidden="true" className="dsd-card">
        <div className="dsd-loading-toolbar">
          <div className="dsd-toolbar__group">
            <Sk height="30px" width="60px" />
            <Sk height="30px" width="120px" />
            <Sk height="30px" width="80px" />
            <Sk height="30px" width="90px" />
          </div>
          <Sk height="38px" width="240px" />
        </div>
        <table className="dsd-tbl">
          <thead>
            <tr>
              <th style={{ width: '34%' }}>{__('WordPress post', TEXT_DOMAIN)}</th>
              <th>{__('Google Doc', TEXT_DOMAIN)}</th>
              <th style={{ width: '150px' }}>{__('Status', TEXT_DOMAIN)}</th>
              <th style={{ width: '130px' }}>{__('Last sync', TEXT_DOMAIN)}</th>
              <th style={{ width: '120px' }} />
            </tr>
          </thead>
          <tbody>
            {rows.map((index) => (
              <tr key={index}>
                <td><Sk height="12px" width="60%" /><div style={{ height: '6px' }} /><Sk height="8px" width="35%" /></td>
                <td><Sk height="10px" width="70%" /></td>
                <td><Sk height="20px" width="80px" /></td>
                <td><Sk height="10px" width="60px" /></td>
                <td><Sk height="20px" width="70px" /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <p className="dsd-footnote" role="status">{__('Loading your sources…', TEXT_DOMAIN)}</p>
    </div>
  );
};
