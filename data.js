/*
  Roadmap data. Edit this file to change the chart.

  Time is in months from the decision to commercialise the tool (month 0).
  A block runs from `start` to `end` on that axis.
  Effort is a relative scale from 1 to 5 with no unit. Months and effort are
  planning assumptions, not measurements.

  Each block has a `lens`: the main risk it reduces, using the four lenses below
  (d desirability, v viability, f feasibility, r responsibility). `lens2` is optional
  and names a second lens the block also contributes to.

  Each stream has an `intro`: one or two sentences shown at the top of its detail layer.

  A block can also have `hidden: true`. Hidden blocks are left off the chart and out of
  the checks. The time axis, lanes and effort chart adjust to the blocks that are shown.

  Rules the page checks automatically:
  1. Blocks in one stream do not overlap.
  2. A block starts at or after the end of every block listed in `after`.
  3. Every block a milestone `needs` ends by the milestone month.
  4. Every block a milestone `releases` starts at or after the milestone month.
*/
window.ROADMAP = {
  months: 36,
  maturity: [
    { id: 'workable', name: 'Workable', by: 'ms1', def: 'The product works for one customer and its users. Support, security and billing are in place, but much is still done by hand.' },
    { id: 'marketable', name: 'Marketable', by: 'ms2', def: 'New customers can be signed, set up and supported repeatedly without custom work, and the offering competes on the factors buyers check.' },
    { id: 'delightful', name: 'Delightful', by: 36, def: 'Customers and their users prefer the product. It runs efficiently at scale and the provider improves it from evidence of use.' }
  ],
  lenses: [
    { id: 'd', name: 'Desirability', def: 'Customers and their users want the product and can use it.' },
    { id: 'v', name: 'Viability', def: 'The provider can sell the product and run it as a business that pays for itself.' },
    { id: 'f', name: 'Feasibility', def: 'The provider can build, run and support the product.' },
    { id: 'r', name: 'Responsibility', def: 'The product is lawful, secure, accessible and safe for the people it affects.' }
  ],
  streams: [
    { id: 'platform', name: 'Product platform', intro: 'The technical base that lets one product serve many organisations. It covers the tenant structure, sign-in and permissions, configuration, the provisioning and metering interfaces, release control per tenant, extension points, and dedicated hosting for customers that need it.' },
    { id: 'experience', name: 'Experience design', intro: 'How customer organisations, their staff and, where relevant, their own clients see and use the product under the customer’s brand. It starts with research on the people involved, then adds theming, a guided administration console, brandable templates and help, and an accessibility conformance report.' },
    { id: 'trust', name: 'Trust, legal and compliance', intro: 'The legal and security evidence that customers will ask for before they buy. It covers intellectual property, standard terms, security evidence and an incident process, then audited certifications.' },
    { id: 'commercial', name: 'Commercial and go-to-market', intro: 'How the product is packaged, priced and sold to customer organisations. It covers customer profiles and pricing, the choice of a pilot customer and the pilot itself, a repeatable sales and implementation method, a check on demand, then implementation partners and cloud marketplaces.' },
    { id: 'services', name: 'Services and delivery', intro: 'The people and processes that set up and support the product for customers. It covers implementation and the split of support between customers and the provider, delivery for the pilot, administrator certification, customer success, and self-service support for smaller customers.' },
    { id: 'operating', name: 'Operating model and organisation', intro: 'How the provider organises itself to run a product business. It covers the test of whether the offering is different enough to justify a separate structure, key leadership roles, service levels and on-call cover, billing, cost allocation, and revenue and tax review.' },
    { id: 'scale', name: 'Scale and reliability', intro: 'The work that keeps the product fast and available as tenants and usage grow. It covers limits and performance targets per tenant, reliability and recovery commitments, scaling for the largest tenants, and controls that stop large tenants from harming themselves or others.' },
    { id: 'migration', name: 'Migration and onboarding', intro: 'Moving existing users and data onto the multi-tenant product. It starts with the parent organisation, which becomes the first tenant, then gives new tenants a way to bring their own data and settings in without help from the provider.' },
    { id: 'governance', name: 'Viability governance', intro: 'How the provider sees early whether the product business is working, and who can act on it. It covers the signals to watch and the thresholds agreed in advance, a regular review of those signals, and a check that demand exists before sales spending grows.' },
    { id: 'ai', name: 'AI capability', intro: 'The staged addition of AI features, from a check of foundations to assistive features, step automation and agentic functions. Each stage depends on the one before and on the platform and trust work around it.' }
  ],
  blocks: [
    /* Product platform */
    { id: 'p1', stream: 'platform', start: 2, end: 6, effort: 4, lens: 'f', lens2: 'r',
      name: 'Tenant tree and isolation', short: 'Tenant tree, isolation',
      note: 'Every customer organisation that uses the product is a tenant. The tree has three levels: the provider, each customer organisation, and its users. A customer can split its tenant into divisions, and its users can include its own clients as well as its staff. Every record, queue, search index and log line includes a tenant key, and one central layer applies the tenant filter to every request.\n\nThis stops one customer’s data from appearing to another, and it keeps a customer’s staff and clients apart where they need to be. Every later block depends on it, so it comes first.',
      after: [] },
    { id: 'p2', stream: 'platform', start: 6, end: 9, effort: 5, lens: 'f', lens2: 'r',
      name: 'Identity, permissions, entitlements and audit', short: 'Identity, permissions, audit',
      note: 'Each tenant signs in through its own identity provider, and a customer can use a separate sign-in for its own clients. Permissions are limited by role and scope, and provider support staff can act inside a customer’s tenant only with that customer’s recorded consent. Entitlements, which record what each tenant has bought, are stored separately from feature flags, which control release. Every action is written to an audit log with the tenant it belongs to.\n\nCustomers need to control their own users, and security reviews ask for this evidence. Keeping entitlements apart from flags means a release switch cannot change what a customer is entitled to.',
      after: [] },
    { id: 'p3', stream: 'platform', start: 9, end: 12, effort: 4, lens: 'f', lens2: 'd',
      name: 'Configuration, domains and tenant lifecycle', short: 'Config, domains, lifecycle',
      note: 'Configuration of the core workflows is stored as data, not code, so each tenant can differ without a separate build. Tenants can use their own domain names, so the product appears at the customer’s own address. Creating, suspending, moving and deleting a tenant are scripted operations that can be repeated.\n\nThe provider will set up many customers. Doing this by hand for each one would limit how many tenants it can support.',
      after: [] },
    { id: 'p4', stream: 'platform', start: 12, end: 18, effort: 3, lens: 'f', lens2: 'v',
      name: 'Provisioning API, usage metering and division reporting', short: 'Provisioning, metering, reporting',
      note: 'A provisioning API lets the provider, and a large customer’s own IT team, create and manage tenants and divisions without manual work. Usage metering records what each tenant consumes, which supports billing and shows the cloud cost of serving each tenant. Division reporting gives a customer with several divisions one view across all of them.\n\nThe provider needs these to bill and to know whether each tenant is profitable, and large customers need them to run the product across their organisation.',
      after: [] },
    { id: 'p5', stream: 'platform', start: 18, end: 22, effort: 2, lens: 'f', lens2: 'd',
      name: 'Deployment rings and per-tenant release visibility', short: 'Release rings, visibility',
      note: 'Releases are rolled out in stages, called rings, so a new version reaches a small group of tenants before the rest. Support staff can see which version and which changes each tenant has.\n\nWithout this, one faulty release reaches every customer at once, and support cannot tell which tenants are affected.',
      after: [] },
    { id: 'p6', stream: 'platform', start: 22, end: 30, effort: 3, lens: 'f', lens2: 'd',
      name: 'Extension points and localisation', short: 'Extension points, localisation',
      note: 'Extension points let a customer add behaviour of its own, such as a custom field or an integration with its other systems, without changing the shared product. Localisation covers language, date, number and currency formats, and translated content for new markets.\n\nBoth widen the set of customers and markets the product can serve without keeping a separate version for each.',
      after: [] },
    { id: 'p7', stream: 'platform', start: 30, end: 36, effort: 3, lens: 'f', lens2: 'r',
      name: 'Dedicated hosting and data residency regions', short: 'Dedicated hosting, residency',
      note: 'Dedicated hosting runs a tenant on infrastructure used only by that tenant. Data residency regions keep a tenant’s data in a chosen country or region.\n\nSome government, health and financial customers require this before they can buy. It is costly to run, so it starts only when demand is committed (milestone 3).',
      after: [] },

    /* Experience design */
    { id: 'e1', stream: 'experience', start: 3, end: 6, effort: 2, lens: 'd',
      name: 'Persona research for staff and client users', short: 'Persona research',
      note: 'Research that defines who uses the product and what each group needs: the customer’s administrators, its staff, and its own clients where the customer offers the product to them under its brand. Research with a customer’s clients needs that customer’s permission.\n\nThe groups are written up as personas, and every later design block uses them.',
      after: [] },
    { id: 'e2', stream: 'experience', start: 6, end: 9, effort: 3, lens: 'd', lens2: 'r',
      name: 'Constrained theming with design tokens', short: 'Constrained theming',
      note: 'Customers can change the product’s appearance, such as logo, colours and fonts, through a fixed set of design tokens. The same branding applies to the parts their staff use and the parts their clients see. The tokens accept only values that keep text readable and that do not break when the product is upgraded.\n\nCustomers get a product that looks like their own, and the provider keeps one design that can be tested for accessibility and upgraded for every tenant.',
      after: ['p1'] },
    { id: 'e3', stream: 'experience', start: 9, end: 12, effort: 4, lens: 'd', lens2: 'f',
      name: 'Guided administration and customer admin console', short: 'Guided admin, admin console',
      note: 'Administrators get guided setup that leads them through the settings in order and checks each value as it is entered. Customers get a first console for managing their users, divisions, branding and settings.\n\nThis is the first part of the product that a pilot customer’s administrators use every day, so it has to work before milestone 1.',
      after: ['p2'] },
    { id: 'e4', stream: 'experience', start: 12, end: 18, effort: 3, lens: 'd',
      name: 'Tenant templates, brandable help and release notes', short: 'Templates, brandable help',
      note: 'Templates let a customer set up a new division or team in a few steps with sensible defaults. Help content and release notes can show the customer’s name and brand, and the customer can edit them.\n\nA customer’s staff and clients should see support content that matches the product they know, not the provider’s brand.',
      after: [] },
    { id: 'e5', stream: 'experience', start: 18, end: 24, effort: 2, lens: 'r', lens2: 'd',
      name: 'Accessibility conformance report', short: 'Accessibility report',
      note: 'A formal report on how well the product meets accessibility standards, written on the Voluntary Product Accessibility Template (VPAT). Public sector and large enterprise buyers often ask for it.\n\nCustomer branding and content changes can make an earlier report inaccurate, so the report is rechecked whenever the limits on theming change.',
      after: [] },
    { id: 'e6', stream: 'experience', start: 24, end: 30, effort: 2, lens: 'd',
      name: 'Customer research agreements', short: 'Research agreements',
      note: 'Contract terms that give the provider structured access to customers’ staff and, where the customer agrees, their clients for research, such as interviews and usage data.\n\nWithout these terms, the provider’s contact with the people who use the product depends on each customer’s goodwill, and research stops at the administrators.',
      after: [] },

    /* Trust, legal and compliance */
    { id: 't1', stream: 'trust', start: 0, end: 3, effort: 2, lens: 'r', lens2: 'v',
      name: 'IP assignments and open-source audit', short: 'IP and licence audit',
      note: 'Written assignments confirm that the organisation owns the code, designs and content of the tool, including work done by employees and contractors. An audit lists the open-source components and the conditions of their licences.\n\nA buyer will ask who owns the product and whether any licence prevents offering it as a service. The answers decide whether the product can be sold at all, so this is done first.',
      after: [] },
    { id: 't2', stream: 'trust', start: 3, end: 8, effort: 3, lens: 'r', lens2: 'v',
      name: 'Customer terms, data processing agreement and sub-processor list', short: 'Contracts and data terms',
      note: 'The legal documents for selling the product: a customer agreement, terms the customer can give its own clients when it offers the product to them under its brand, a data processing agreement, and a list of sub-processors, which are the outside companies that handle customer data on the provider’s behalf.\n\nThese set who is responsible for what, and enterprise buyers ask for them before they sign.',
      after: [] },
    { id: 't3', stream: 'trust', start: 8, end: 12, effort: 3, lens: 'r', lens2: 'd',
      name: 'Security evidence and incident process', short: 'Security evidence',
      note: 'The evidence a security review asks for: a completed Cloud Security Alliance questionnaire (CAIQ), an independent penetration test, an incident and breach process with notification times written into contracts, backup and recovery that has been tested, and clearance to use the product name as a trademark.\n\nHaving this ready before the pilot shortens the customer’s own approval process.',
      after: [] },
    { id: 't4', stream: 'trust', start: 12, end: 24, effort: 4, lens: 'r', lens2: 'd',
      name: 'SOC 2 or ISO 27001, and CSA STAR listing', short: 'SOC 2 or ISO 27001',
      note: 'An independent audit of the provider’s security controls. SOC 2 Type 1 reports that the controls are designed correctly at one point in time. Type 2 reports that they worked over a period of time. ISO 27001 is an alternative certification. A listing in the Cloud Security Alliance’s STAR registry then makes the results public.\n\nMany enterprise customers cannot sign without one of these reports.',
      after: [] },
    { id: 't5', stream: 'trust', start: 26, end: 34, effort: 3, lens: 'r', lens2: 'v',
      name: 'Government and sector certifications', short: 'Government, sector certifications',
      note: 'Certifications that particular sectors and governments require: FedRAMP for US federal agencies, Cyber Essentials Plus in the UK, and contract terms and controls for health and financial services customers.\n\nEach takes months and has running costs, so each starts only once demand for it is committed.',
      after: [] },

    /* Commercial and go-to-market */
    { id: 'c1', stream: 'commercial', start: 3, end: 9, effort: 2, lens: 'v', lens2: 'd',
      name: 'Customer profiles, packaging and pricing', short: 'Profiles, pricing',
      note: 'A profile of the customer organisation and of the people who use the product there: its administrators, its staff and, where relevant, its own clients. The profiles define three nested audiences: the whole enterprise market, a target segment within it that the provider turns away today but could serve with a defined set of capabilities, and a showcase customer within that segment. Packaging and a price list set what customers pay for, and the price covers the cost of serving them.\n\nIf the packaging does not match how customers buy, or the price does not cover the cost to serve, sales will not grow profitably.',
      after: [] },
    { id: 'c2', stream: 'commercial', start: 9, end: 12, effort: 2, lens: 'v', lens2: 'd',
      name: 'Pilot customer selection and agreement', short: 'Pilot customer agreement',
      note: 'Choose the first customer and agree the terms of the pilot. The customer should come from the target segment and meet written criteria: its size, region, regulation level and technology fit, a real need it will use in production, and willingness to be named in a case study. A customer with a close relationship to the provider is easier to work with.\n\nThe agreement should avoid custom features or exclusive terms for this customer, because they would split the product.',
      after: ['t2'] },
    { id: 'c3', stream: 'commercial', start: 12, end: 18, effort: 3, lens: 'd', lens2: 'v',
      name: 'Pilot with one customer', short: 'Pilot customer live',
      note: 'One customer runs the product with some of its own staff and, where relevant, its clients, under its own brand. The pilot tests multi-tenant operation, support and customer branding under real use, and it measures the time from signing to first value.\n\nIts results decide whether further customers are signed at milestone 2.',
      after: ['p3', 't3'] },
    { id: 'c4', stream: 'commercial', start: 18, end: 24, effort: 4, lens: 'v',
      name: 'Sales playbook and implementation method', short: 'Sales and implementation',
      note: 'The process and materials that let the provider sign and set up a second and third customer without improvising: qualification criteria, a sales playbook, rules for who owns each account, and a standard implementation plan with clear steps and timings.\n\nWithout these, each new customer is handled differently, and the cost of each sale stays high.',
      after: [] },
    { id: 'c6', stream: 'commercial', start: 24, end: 26, effort: 1, lens: 'd', lens2: 'v',
      name: 'Demand evidence check before sales scale-up', short: 'Demand evidence check',
      note: 'A check, before any increase in sales spending, that customers are already asking for the product. The evidence is the number of customers that signed after trying the product, the share of new pipeline that started from product use rather than outbound selling, pilot results, and whether every deal commitment depends only on capabilities that have shipped.\n\nIf the evidence is weak, the implementation partner and marketplace work that follows is reduced or delayed. Sales growth is funded on demand that exists, not on a forecast.',
      after: ['c4'] },
    { id: 'c5', stream: 'commercial', start: 26, end: 36, effort: 4, lens: 'v',
      name: 'Implementation partners and cloud marketplaces', short: 'Partners, marketplaces',
      note: 'Implementation partners, such as systems integrators and consultancies, set up and extend the product for customers the provider cannot serve directly. Marketplace listings let customers buy through the cloud platforms they already use.\n\nThese widen reach once demand is committed. They also add contract and support complexity, so they come last.',
      after: [] },

    /* Services and delivery */
    { id: 's1', stream: 'services', start: 6, end: 12, effort: 2, lens: 'v', lens2: 'f',
      name: 'Implementation consultant and support tiers', short: 'Consulting, support tiers',
      note: 'One consultant on the provider’s side helps customers configure and adopt the product. A support model splits the work: the customer’s own administrators answer first-line questions from their staff and clients, and the provider handles second-line problems they cannot solve.\n\nThis is agreed before the pilot so that every question has a known owner.',
      after: [] },
    { id: 's2', stream: 'services', start: 12, end: 18, effort: 3, lens: 'f', lens2: 'd',
      name: 'Pilot delivery and support', short: 'Pilot delivery, support',
      note: 'The provider delivers the pilot and supports it day to day, and records everything the customer could not do without the provider.\n\nThat record sets the training, documentation and tools that other customers need to run the product themselves.',
      after: ['c2'] },
    { id: 's3', stream: 'services', start: 18, end: 24, effort: 3, lens: 'v', lens2: 'f',
      name: 'Administrator certification tied to escalation rights', short: 'Certification, escalation',
      note: 'Customer staff earn a certification for a role, such as administrator or support lead. The certification decides who may escalate a problem to the provider.\n\nThis keeps the provider’s second-line support for problems that trained customer staff cannot resolve.',
      after: [] },
    { id: 's4', stream: 'services', start: 24, end: 30, effort: 3, lens: 'v', lens2: 'd',
      name: 'Customer success with health data', short: 'Customer success',
      note: 'A customer success team uses adoption and health data about each customer to act early, for example when usage falls or a division stops using the product. Customers can see the same data.\n\nRenewals and expansion depend on customers getting value, and the data shows where they are not.',
      after: [] },
    { id: 's5', stream: 'services', start: 30, end: 36, effort: 2, lens: 'v',
      name: 'Self-service support for smaller customers', short: 'Self-service support',
      note: 'Smaller customers are supported through self-service help, a community and implementation partners, not one by one by the provider.\n\nThe provider cannot support many small customers individually at a reasonable cost.',
      after: [] },

    /* Operating model and organisation */
    { id: 'o1', stream: 'operating', start: 0, end: 4, effort: 3, lens: 'v',
      name: 'Differentiation test, structure and funding', short: 'Structure and funding',
      note: 'A test of whether the tool is a source of competitive advantage for the parent organisation, since selling it to others could weaken that advantage. If the test is passed, the organisation chooses a structure: a separate unit with a senior sponsor, one business model, and protected funding with the criteria for continuing agreed before work starts.\n\nThis decides whether the rest of the roadmap goes ahead.',
      after: [] },
    { id: 'o2', stream: 'operating', start: 4, end: 9, effort: 3, lens: 'v', lens2: 'f',
      name: 'Product management, sales and customer success leads', short: 'Market-facing leads',
      note: 'Named people responsible for product management, sales and customer success, either hired or assigned from inside the organisation.\n\nUntil now the tool has had users, not customers. These roles turn feedback and customer relationships into decisions.',
      after: [] },
    { id: 'o3', stream: 'operating', start: 9, end: 12, effort: 3, lens: 'f', lens2: 'v',
      name: 'Service levels, on-call cover and billing', short: 'SLOs, on-call, billing',
      note: 'Service level objectives set the uptime and response times that the provider commits to. On-call cover means someone can respond to an outage at any hour. Billing collects payment from the first external customer.\n\nAn outside customer expects all three in the contract, which an internal team does not.',
      after: [] },
    { id: 'o4', stream: 'operating', start: 12, end: 20, effort: 3, lens: 'v',
      name: 'FinOps allocation and customer concentration tracking', short: 'FinOps, concentration',
      note: 'FinOps allocation assigns cloud costs to individual tenants, so the provider knows what each one costs to serve. Customer concentration tracking measures how much revenue depends on each customer.\n\nThe first shows whether the price covers cost. The second shows the risk of losing a large customer.',
      after: [] },
    { id: 'o5', stream: 'operating', start: 20, end: 26, effort: 2, lens: 'r', lens2: 'v',
      name: 'Revenue recognition and indirect tax review', short: 'Revenue recognition, tax',
      note: 'Revenue recognition under IFRS 15 sets how subscription revenue and implementation fees are split and reported over time, and whether the provider is the principal or an agent where a marketplace or partner takes part in the sale. A tax review checks where digital services are taxed in each market.\n\nBoth need to be settled before revenue grows beyond the pilot.',
      after: [] },
    { id: 'o6', stream: 'operating', start: 26, end: 30, effort: 2, lens: 'v',
      name: 'Structure and continuation review', short: 'Continuation review',
      note: 'A formal review of the unit against the continuation criteria set in the first block of this stream, using the records of the quarterly viability reviews. The review decides whether the unit continues, changes structure or stops.\n\nThe criteria were agreed at the start, so the decision does not depend on opinions at the time of the review.',
      after: [] },

    /* Scale and reliability */
    { id: 'r1', stream: 'scale', start: 6, end: 12, effort: 2, lens: 'f', lens2: 'r',
      name: 'Tenant limits and performance baseline', short: 'Limits and baseline',
      note: 'Limits on how much compute, storage and request volume each tenant can use, and a measured baseline of performance at the volumes the pilot customer expects. Limits stop one tenant from slowing everyone else down.\n\nThe baseline is what later scaling work is measured against, and it shows early whether the shared platform can carry the expected load.',
      after: ['p1'] },
    { id: 'r2', stream: 'scale', start: 12, end: 18, effort: 3, lens: 'f', lens2: 'r',
      name: 'Reliability targets and disaster recovery', short: 'Reliability and recovery',
      note: 'Availability targets for the service, redundancy across zones, and a tested plan to restore service and data in another region. Recovery times are written down so they can become contract commitments.\n\nCustomers depend on the product for their own staff and clients, so the provider has to show it can meet the availability it promises.',
      after: ['r1'] },
    { id: 'r3', stream: 'scale', start: 18, end: 26, effort: 3, lens: 'f', lens2: 'v',
      name: 'Scaling for the largest tenants', short: 'Large-tenant scaling',
      note: 'Automatic scaling, and testing at the size of the largest customers the provider expects to sign. This covers large numbers of users, projects and records in one tenant, and the screens that manage them.\n\nThe largest customers often bring the most revenue, so the platform must not set a ceiling on the deals the provider can win.',
      after: ['r2'] },
    { id: 'r4', stream: 'scale', start: 26, end: 34, effort: 2, lens: 'd', lens2: 'f',
      name: 'Guardrails and controls for large tenants', short: 'Large-tenant guardrails',
      note: 'Controls that let a large tenant restrict access, share approved settings and templates across teams, and prevent common errors. Administrators also get one view across all of their teams.\n\nLarge organisations buy control as much as features. Without it, their administrators cannot manage the product as it spreads across their teams.',
      after: ['r3'] },

    /* Migration and onboarding */
    { id: 'm1', stream: 'migration', start: 12, end: 18, effort: 3, lens: 'f', lens2: 'd',
      name: 'Move the parent onto the multi-tenant product', short: 'Parent migration',
      note: 'The parent organisation moves from its own instance onto the multi-tenant product as a tenant, with its history, users and settings. Until it moves, the provider runs two versions of the product.\n\nMoving the parent also tests the tenant model and the migration tools on the user base that knows the product best.',
      after: ['p3'] },
    { id: 'm2', stream: 'migration', start: 18, end: 24, effort: 2, lens: 'd', lens2: 'f',
      name: 'Self-service import for new tenants', short: 'Self-service import',
      note: 'Tools that let a new tenant bring in its existing data, settings and history from other tools without help from the provider.\n\nThe cost and risk of moving is often what stops a customer from switching. Self-service import lowers that cost for every new customer.',
      after: ['m1'] },

    /* Viability governance */
    { id: 'g1', stream: 'governance', start: 0, end: 4, effort: 2, lens: 'v',
      name: 'Viability signals, thresholds and decision rights', short: 'Signals and thresholds',
      note: 'A short list of signals that show whether the product business is working, each with a threshold agreed before work starts. The signals cover demand (where new pipeline comes from, how many prospects are turned away because a capability is missing, win rates and sales cycle length), economics (sales cost for each dollar of new recurring revenue, and gross and net retention), and delivery (how much that sales has committed to customers has shipped). The block also names who can slow, change or stop each stream.\n\nAgreeing thresholds in advance means a weak signal leads to a decision, not to a debate about whether the signal matters.',
      after: [] },
    { id: 'g2', stream: 'governance', start: 4, end: 36, effort: 1, lens: 'v',
      name: 'Quarterly viability review', short: 'Quarterly review',
      note: 'A review each quarter of the signals against their thresholds, with input from sales, delivery and support staff as well as the figures. Each review records one of three outcomes for each stream: continue, adjust or stop. The formal continuation review in the operating model stream uses these records.\n\nA regular review finds problems while they are still cheap to fix, for example sales targets that depend on features that have not shipped, or pipeline that comes only from outbound effort.',
      after: ['g1'] },

    /* AI capability */
    { id: 'a1', stream: 'ai', start: 18, end: 22, effort: 2, lens: 'f', lens2: 'r',
      name: 'AI foundations check', short: 'AI foundations',
      note: 'A check that the product can support AI features safely before any are released. A model gateway records each AI call with its tenant. Each tenant can switch AI on or off. Model providers are listed as sub-processors, and AI terms are added to customer contracts.\n\nThis lets the provider measure AI use and cost for each tenant and keep its contract promises about data.',
      after: ['p4'] },
    { id: 'a2', stream: 'ai', start: 22, end: 27, effort: 3, lens: 'd', lens2: 'r',
      name: 'Stage 1: assistive features', short: 'Stage 1 assistive',
      note: 'Features that draft, summarise and search a tenant’s content. A person always reviews and accepts the output before it is used. Usage is metered and capped for each tenant.\n\nThis is the lowest-risk use of AI, because a person approves every result.',
      after: [] },
    { id: 'a3', stream: 'ai', start: 27, end: 32, effort: 4, lens: 'f', lens2: 'r',
      name: 'Stage 2: step automation', short: 'Stage 2 step automation',
      note: 'AI classifies, routes and extracts information inside existing workflows, so it takes over single steps, not whole tasks. Review queues let people check uncertain results. An evaluation harness, which is a test set that measures accuracy before each change, and an audit record of AI decisions are included.\n\nThe provider can show a customer how well each automated step performs and why it made a decision.',
      after: [] },
    { id: 'a4', stream: 'ai', start: 32, end: 36, effort: 4, lens: 'f', lens2: 'r',
      name: 'Stage 3: agentic functions', short: 'Stage 3 agentic',
      note: 'AI pursues multi-step goals and uses tools, such as updating a record or sending a message. Each tool call uses credentials limited to one tenant and only the permissions it needs. Stop controls end a run at any time, and per-tenant cost limits cap spending. An AI management system in the style of ISO/IEC 42001 sets the governance.\n\nRisk is highest at this stage because the AI acts, not only advises, so these controls are required first. The block continues beyond month 36.',
      after: [] }
  ],
  milestones: [
    { id: 'ms1', month: 12, label: 'Milestone 1: pilot customer live', name: 'Pilot customer goes live',
      note: 'The pilot customer is using the product. The foundation blocks listed on this milestone are finished.',
      needs: ['p1', 'p2', 'p3', 'e3', 't1', 't2', 't3', 'o1', 'o3', 's1', 'c2', 'r1'],
      releases: ['p4', 'e4', 't4', 'c3', 's2', 'o4'] },
    { id: 'ms2', month: 18, label: 'Milestone 2: next customers sign', name: 'Next customers can sign',
      note: 'Further customers can sign contracts. The pilot has shown that multi-tenant operation, support and customer branding work.',
      needs: ['p4', 'e4', 'c3', 's2', 'r2', 'm1'],
      releases: ['p5', 'e5', 'c4', 's3', 'a1'] },
    { id: 'ms3', month: 26, label: 'Milestone 3: demand committed', name: 'Demand committed',
      note: 'A trigger, not a date. The most specialised capabilities start only when demand is committed, so this month moves with the market.',
      needs: ['t4', 'e5', 'c6', 'g1'],
      releases: ['t5', 'c5', 'p7'] }
  ]
};
