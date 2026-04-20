import { Button, Table } from 'antd';
import { PlusOutlined } from '@ant-design/icons';

interface Asset {
  id: number;
  name: string;
  description?: string;
  entityType: string;
}

interface Props {
  title: string;
  items: Asset[];
  onNavigate: (id: number, type: string) => void;
  onCreateSuccess: () => void;
  createType: string;
  parentId: number;
}

const CARD_THRESHOLD = 6;

export default function ChildAssetList({ title, items, onNavigate, onCreateSuccess }: Props) {
  const isGrid = items.length <= CARD_THRESHOLD;

  return (
    <div style={{ marginTop: 24 }}>
      {/* Title row */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <span style={{ fontWeight: 600, fontSize: 14 }}>{title}（{items.length}）</span>
        <Button size="small" icon={<PlusOutlined />} onClick={onCreateSuccess}>新建</Button>
      </div>

      {/* Card grid */}
      {isGrid ? (
        <div
          data-testid="child-asset-grid"
          style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}
        >
          {items.map(item => (
            <div
              key={item.id}
              onClick={() => onNavigate(item.id, item.entityType)}
              style={{
                padding: '12px 16px',
                background: '#fff',
                border: '1px solid #e5e7eb',
                borderRadius: 8,
                cursor: 'pointer',
                transition: 'box-shadow 0.2s',
              }}
              onMouseEnter={e => (e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,0,0,0.1)')}
              onMouseLeave={e => (e.currentTarget.style.boxShadow = 'none')}
            >
              <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 4 }}>{item.name}</div>
              {item.description && (
                <div style={{
                  fontSize: 12,
                  color: '#6b7280',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}>
                  {item.description}
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        /* Compact table */
        <Table
          size="small"
          dataSource={items}
          rowKey="id"
          pagination={false}
          onRow={record => ({
            onClick: () => onNavigate(record.id, record.entityType),
            style: { cursor: 'pointer' },
          })}
          columns={[
            {
              title: '名称',
              dataIndex: 'name',
              key: 'name',
              render: (v) => <span style={{ fontWeight: 500 }}>{v}</span>,
            },
            {
              title: '描述',
              dataIndex: 'description',
              key: 'description',
              ellipsis: true,
              render: (v) => <span style={{ color: '#6b7280' }}>{v || '—'}</span>,
            },
          ]}
        />
      )}
    </div>
  );
}
