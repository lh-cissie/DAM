import { useState } from 'react'
import {
  Tabs,
  Table,
  Button,
  Space,
  Tag,
  Select,
  Modal,
  Form,
  Input,
  message,
  Popconfirm,
  Card,
} from 'antd'
import { PlusOutlined, UserAddOutlined } from '@ant-design/icons'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import http from '../api/http'
import type { User, BusinessGroup, SystemRole, GroupRole } from '../types'

const { TabPane } = Tabs

// ---- User management ----
function UsersTab() {
  const qc = useQueryClient()

  const { data: users = [], isLoading } = useQuery({
    queryKey: ['admin', 'users'],
    queryFn: () => http.get<User[]>('/admin/users').then(r => r.data),
  })

  const updateRoleMutation = useMutation({
    mutationFn: ({ id, role }: { id: number; role: SystemRole }) =>
      http.put(`/admin/users/${id}/role`, { role }),
    onSuccess: () => {
      message.success('角色已更新')
      qc.invalidateQueries({ queryKey: ['admin', 'users'] })
    },
    onError: () => message.error('更新失败'),
  })

  const columns = [
    { title: 'ID', dataIndex: 'id', width: 60 },
    { title: '姓名', dataIndex: 'name' },
    { title: '邮箱', dataIndex: 'email' },
    {
      title: '系统角色',
      dataIndex: 'systemRole',
      render: (role: SystemRole, record: User) => (
        <Select
          value={role}
          style={{ width: 160 }}
          onChange={(val) => updateRoleMutation.mutate({ id: record.id, role: val })}
          options={[
            { value: 'VISITOR', label: 'VISITOR' },
            { value: 'SYSTEM_ADMIN', label: 'SYSTEM_ADMIN' },
          ]}
        />
      ),
    },
  ]

  return (
    <Table
      rowKey="id"
      loading={isLoading}
      dataSource={users}
      columns={columns}
      pagination={{ pageSize: 20 }}
    />
  )
}

// ---- Group management ----
interface GroupMember {
  userId: number
  userName: string
  userEmail: string
  role: GroupRole
}

function GroupsTab() {
  const qc = useQueryClient()
  const [createOpen, setCreateOpen] = useState(false)
  const [inviteOpen, setInviteOpen] = useState(false)
  const [selectedGroup, setSelectedGroup] = useState<BusinessGroup | null>(null)
  const [form] = Form.useForm()
  const [inviteForm] = Form.useForm()

  const { data: groups = [], isLoading } = useQuery({
    queryKey: ['admin', 'groups'],
    queryFn: () => http.get<BusinessGroup[]>('/groups').then(r => r.data),
  })

  const { data: members = [] } = useQuery({
    queryKey: ['admin', 'groups', selectedGroup?.id, 'members'],
    queryFn: () =>
      http.get<GroupMember[]>(`/groups/${selectedGroup!.id}/members`).then(r => r.data),
    enabled: !!selectedGroup,
  })

  const createGroupMutation = useMutation({
    mutationFn: (data: { name: string; description: string }) =>
      http.post('/groups', data),
    onSuccess: () => {
      message.success('业务组已创建')
      qc.invalidateQueries({ queryKey: ['admin', 'groups'] })
      setCreateOpen(false)
      form.resetFields()
    },
    onError: () => message.error('创建失败'),
  })

  const inviteMutation = useMutation({
    mutationFn: (data: { email: string; role: GroupRole }) =>
      http.post(`/groups/${selectedGroup!.id}/members`, data),
    onSuccess: () => {
      message.success('邀请成功')
      qc.invalidateQueries({ queryKey: ['admin', 'groups', selectedGroup?.id, 'members'] })
      setInviteOpen(false)
      inviteForm.resetFields()
    },
    onError: () => message.error('邀请失败'),
  })

  const removeMemberMutation = useMutation({
    mutationFn: (userId: number) =>
      http.delete(`/groups/${selectedGroup!.id}/members/${userId}`),
    onSuccess: () => {
      message.success('已移除')
      qc.invalidateQueries({ queryKey: ['admin', 'groups', selectedGroup?.id, 'members'] })
    },
    onError: () => message.error('操作失败'),
  })

  const updateMemberRoleMutation = useMutation({
    mutationFn: ({ userId, role }: { userId: number; role: GroupRole }) =>
      http.put(`/groups/${selectedGroup!.id}/members/${userId}/role`, { role }),
    onSuccess: () => {
      message.success('角色已更新')
      qc.invalidateQueries({ queryKey: ['admin', 'groups', selectedGroup?.id, 'members'] })
    },
    onError: () => message.error('操作失败'),
  })

  const groupColumns = [
    { title: 'ID', dataIndex: 'id', width: 60 },
    { title: '名称', dataIndex: 'name' },
    { title: '描述', dataIndex: 'description', ellipsis: true },
    {
      title: '操作',
      render: (_: unknown, record: BusinessGroup) => (
        <Button size="small" onClick={() => setSelectedGroup(record)}>
          管理成员
        </Button>
      ),
    },
  ]

  const memberColumns = [
    { title: 'ID', dataIndex: 'userId', width: 60 },
    { title: '姓名', dataIndex: 'userName' },
    { title: '邮箱', dataIndex: 'userEmail' },
    {
      title: '角色',
      dataIndex: 'role',
      render: (role: GroupRole, record: GroupMember) => (
        <Select
          value={role}
          style={{ width: 160 }}
          onChange={(val) =>
            updateMemberRoleMutation.mutate({ userId: record.userId, role: val })
          }
          options={[
            { value: 'MAINTAINER', label: 'MAINTAINER' },
            { value: 'COLLABORATOR', label: 'COLLABORATOR' },
          ]}
        />
      ),
    },
    {
      title: '操作',
      render: (_: unknown, record: GroupMember) => (
        <Popconfirm
          title="确认移除该成员？"
          onConfirm={() => removeMemberMutation.mutate(record.userId)}
        >
          <Button danger size="small">
            移除
          </Button>
        </Popconfirm>
      ),
    },
  ]

  return (
    <div>
      <Space style={{ marginBottom: 16 }}>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>
          新建业务组
        </Button>
        {selectedGroup && (
          <Button icon={<UserAddOutlined />} onClick={() => setInviteOpen(true)}>
            邀请成员 - {selectedGroup.name}
          </Button>
        )}
        {selectedGroup && (
          <Tag closable onClose={() => setSelectedGroup(null)}>
            当前组：{selectedGroup.name}
          </Tag>
        )}
      </Space>

      <Table
        rowKey="id"
        loading={isLoading}
        dataSource={groups}
        columns={groupColumns}
        pagination={{ pageSize: 10 }}
        style={{ marginBottom: selectedGroup ? 24 : 0 }}
      />

      {selectedGroup && (
        <Card title={`${selectedGroup.name} 的成员列表`} size="small">
          <Table
            rowKey="userId"
            dataSource={members}
            columns={memberColumns}
            pagination={false}
            size="small"
          />
        </Card>
      )}

      <Modal
        title="新建业务组"
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={createGroupMutation.isPending}
      >
        <Form form={form} layout="vertical" onFinish={createGroupMutation.mutate}>
          <Form.Item name="name" label="名称" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="description" label="描述">
            <Input.TextArea rows={3} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={`邀请成员加入 ${selectedGroup?.name}`}
        open={inviteOpen}
        onCancel={() => setInviteOpen(false)}
        onOk={() => inviteForm.submit()}
        confirmLoading={inviteMutation.isPending}
      >
        <Form form={inviteForm} layout="vertical" onFinish={inviteMutation.mutate}>
          <Form.Item name="email" label="邮箱" rules={[{ required: true, type: 'email' }]}>
            <Input placeholder="用户邮箱" />
          </Form.Item>
          <Form.Item name="role" label="角色" initialValue="COLLABORATOR" rules={[{ required: true }]}>
            <Select
              options={[
                { value: 'MAINTAINER', label: 'MAINTAINER' },
                { value: 'COLLABORATOR', label: 'COLLABORATOR' },
              ]}
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}

export default function AdminPage() {
  return (
    <div style={{ padding: 24 }}>
      <h2 style={{ marginBottom: 16 }}>系统管理</h2>
      <Tabs defaultActiveKey="users">
        <TabPane tab="用户管理" key="users">
          <UsersTab />
        </TabPane>
        <TabPane tab="业务组管理" key="groups">
          <GroupsTab />
        </TabPane>
      </Tabs>
    </div>
  )
}
