import { Column, DataType, Default, Model, Table, Unique } from 'sequelize-typescript';

@Table({ tableName: 'audit_log', underscored: true, updatedAt: false })
export class AuditLogModel extends Model {
  @Default(DataType.UUIDV4)
  @Column({ type: DataType.UUID, primaryKey: true })
  declare id: string;

  @Unique
  @Column({ type: DataType.INTEGER, allowNull: false })
  declare seq: number;

  @Column({ type: DataType.STRING(100), allowNull: false })
  declare eventType: string;

  @Column({ type: DataType.STRING(128), allowNull: true })
  declare actorId: string | null;

  @Column({ type: DataType.STRING(100), allowNull: false })
  declare resourceType: string;

  @Column({ type: DataType.STRING(128), allowNull: true })
  declare resourceId: string | null;

  @Column({ type: DataType.JSONB, allowNull: false })
  declare metadataJson: Record<string, unknown>;

  @Column({ type: DataType.STRING(64), allowNull: false })
  declare prevHash: string;

  @Column({ type: DataType.STRING(64), allowNull: false })
  declare hash: string;
}
