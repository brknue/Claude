/* Catalog placement only. Original project URLs and download manifests remain stable.
   New entries stay in Projects until assigned a more specific home. */
(function () {
  const groups = {
    apps: ['trailplan','daily','crbpdf','fuel-check','plain-wiki','youtube-to-pdf','verity'],
    learning: ['diylab','simple-diylab','spark-lab','simple-circuits','anatomy-3d','bio-genetik','mathe-klar','lingua-local','der-die-das','fluent-path'],
    games: ['rookstorm','simplechess'],
    websites: ['citypulse']
  };
  const alsoInProjects = ['rookstorm'];
  const catalog = window.CRB_CATALOG = {};
  for (const [section, ids] of Object.entries(groups)) {
    catalog[section] = (window.PLAIN_PROJECTS || []).filter(p => ids.includes(p.id)).map(p => {
      if (!alsoInProjects.includes(p.id)) p.section = section;
      return {...p, open:new URL(p.open, location.origin + '/Claude/').href, entry:'/Claude/' + p.entry};
    });
  }
})();
