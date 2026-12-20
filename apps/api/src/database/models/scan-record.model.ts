import { Column, DataType, Default, Model, Table } from 'sequelize-typescript';

@Table({ tableName: 'scan_records', underscored: true })
export class ScanRecordModel extends Model {
  @Default(DataType.UUIDV4)
  @Column({ type: DataType.UUID, primaryKey: true })
  declare id: string;

  @Column({ type: DataType.UUID, allowNull: false })
  declare userId: string;

  @Column({ type: DataType.UUID, allowNull: true })
  declare familyMemberId: string | null;

  @Column({ type: DataType.ENUM('image', 'text'), allowNull: false })
  declare scanType: 'image' | 'text';

  @Column({ type: DataType.STRING(64), allowNull: true })
  declare imageSha256: string | null;

  @Column({ type: DataType.JSONB, allowNull: false })
  declare extractedJson: unknown;

  @Default(false)
  @Column({ type: DataType.BOOLEAN, allowNull: false })
  declare privacyMasked: boolean;

  @Default(false)
  @Column({ type: DataType.BOOLEAN, allowNull: false })
  declare isDemoData: boolean;
}
