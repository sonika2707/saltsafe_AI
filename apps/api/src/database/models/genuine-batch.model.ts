import { Column, DataType, Default, Model, Table, Unique } from 'sequelize-typescript';

@Table({ tableName: 'genuine_batches', underscored: true })
export class GenuineBatchModel extends Model {
  @Default(DataType.UUIDV4)
  @Column({ type: DataType.UUID, primaryKey: true })
  declare id: string;

  @Column({ type: DataType.STRING(255), allowNull: false })
  declare brandName: string;

  @Column({ type: DataType.STRING(128), allowNull: false })
  declare batchNo: string;

  @Column({ type: DataType.STRING(32), allowNull: false })
  declare mfgDate: string;

  @Column({ type: DataType.STRING(32), allowNull: false })
  declare expDate: string;

  @Unique
  @Column({ type: DataType.STRING(128), allowNull: false })
  declare uniqueProductId: string;

  @Default(true)
  @Column({ type: DataType.BOOLEAN, allowNull: false })
  declare isDemoData: boolean;
}
