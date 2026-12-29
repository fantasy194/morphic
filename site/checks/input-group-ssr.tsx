import * as React from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import {
  Icon,
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
} from '@fantasy194/morphic';
import '@fantasy194/morphic/styles.css';

declare global {
  interface Window {
    hydrateInputGroup?: () => void;
  }
}

const parameters = new URLSearchParams(location.search);
const dir = parameters.get('dir') === 'rtl' ? 'rtl' : 'ltr';
const density = parameters.get('density') === 'default' ? 'default' : 'compact';
const hideLabel = parameters.get('hideLabel') === 'true';
const requestedFieldDensity = parameters.get('fieldDensity');
const fieldDensity =
  requestedFieldDensity === 'default' || requestedFieldDensity === 'compact'
    ? requestedFieldDensity
    : undefined;

function ServerFixture() {
  return (
    <InputGroup density={density} dir={dir} style={{ width: 440 }}>
      <InputGroupInput
        id="server-search"
        label="Search terms"
        density={fieldDensity}
        hideLabel={hideLabel}
        hint="Example help"
        type="search"
        size={18}
        defaultValue="draft"
        clearable
        clearLabel="Clear search"
      />
      <InputGroupAddon>
        <InputGroupText>Prefix</InputGroupText>
      </InputGroupAddon>
      <InputGroupAddon align="inline-end">
        <InputGroupButton
          type="button"
          onClick={() => {
            const output = document.getElementById('action-count')!;
            output.textContent = String(Number(output.textContent) + 1);
          }}
        >
          Go
        </InputGroupButton>
      </InputGroupAddon>
    </InputGroup>
  );
}

function LiveFixture() {
  const [submissions, setSubmissions] = React.useState(0);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        setSubmissions((count) => count + 1);
      }}
    >
      <InputGroup density="compact">
        <InputGroupInput
          label="Search terms"
          type="search"
          defaultValue="Test"
          clearable
          clearLabel="Clear search"
          filters={{ label: 'Search filters', title: 'Filters', content: 'Options' }}
        />
        <InputGroupAddon>
          <Icon name="search" size={16} aria-hidden="true" />
        </InputGroupAddon>
        <InputGroupAddon align="inline-end">
          <InputGroupButton type="submit" iconLabel="Search">
            <Icon name="arrow-right" size={16} />
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
      <output data-testid="submissions">{submissions}</output>
    </form>
  );
}

const root = document.getElementById('root')!;
if (parameters.get('mode') === 'live') {
  createRoot(root).render(<LiveFixture />);
} else {
  const tree = <ServerFixture />;
  root.innerHTML = renderToString(tree);
  window.hydrateInputGroup = () => {
    hydrateRoot(root, tree, { onRecoverableError: (error) => console.error(error) });
  };
}
