import { Select } from '@fantasy194/morphic';

function Device({ path }: { path: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={path} />
    </svg>
  );
}

export default function Example() {
  return (
    <Select
      name="output"
      label="Audio output"
      defaultValue="studio"
      items={[
        {
          value: 'studio',
          label: 'Studio speakers',
          icon: <Device path="M3 9h4l5-4v14l-5-4H3z M16 9q3 3 0 6 M19 6q5 6 0 12" />,
        },
        {
          value: 'headphones',
          label: 'Headphones',
          icon: (
            <Device path="M3 16v-4a9 9 0 0 1 18 0v4 M3 14h5v7H6a3 3 0 0 1-3-3z M21 14h-5v7h2a3 3 0 0 0 3-3z" />
          ),
        },
        {
          value: 'tv',
          label: 'Living room',
          icon: <Device path="M4 4h16q2 0 2 2v9q0 2-2 2H4q-2 0-2-2V6q0-2 2-2 M8 21h8" />,
        },
        {
          value: 'phone',
          label: 'Phone',
          disabled: true,
          icon: <Device path="M8 2h8q2 0 2 2v16q0 2-2 2H8q-2 0-2-2V4q0-2 2-2 M11 18h2" />,
        },
      ]}
    />
  );
}
