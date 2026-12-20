import { Column, DataType, Default, Model, Table, Unique } from 'sequelize-typescript';

@Table({ tableName: 'users', underscored: true })
export class UserModel extends Model {
  @Default(DataType.UUIDV4)
  @Column({ type: DataType.UUID, primaryKey: true })
  declare id: string;

  @Unique
  @Column({ type: DataType.STRING(255), allowNull: false })
  declare email: string;

  @Column({ type: DataType.TEXT, allowNull: false })
  declare passwordHash: string;

  @Default('user')
  @Column({ type: DataType.ENUM('user', 'caregiver'), allowNull: false })
  declare role: 'user' | 'caregiver';

  @Column({ type: DataType.TEXT, allowNull: false })
  declare displayNameEncrypted: string;

  @Column({ type: DataType.TEXT, allowNull: true })
  declare refreshTokenHash: string | null;

  @Default(false)
  @Column({ type: DataType.BOOLEAN, allowNull: false })
  declare isDemoData: boolean;
}
