import { BelongsTo, Column, DataType, Default, ForeignKey, Model, Table, Unique } from 'sequelize-typescript';
import { FamilyMemberModel } from './family-member.model';
import { UserModel } from './user.model';

@Table({ tableName: 'share_links', underscored: true })
export class ShareLinkModel extends Model {
  @Default(DataType.UUIDV4)
  @Column({ type: DataType.UUID, primaryKey: true })
  declare id: string;

  @ForeignKey(() => FamilyMemberModel)
  @Column({ type: DataType.UUID, allowNull: false })
  declare familyMemberId: string;

  @BelongsTo(() => FamilyMemberModel)
  declare familyMember?: FamilyMemberModel;

  @ForeignKey(() => UserModel)
  @Column({ type: DataType.UUID, allowNull: false })
  declare createdByUserId: string;

  @Unique
  @Column({ type: DataType.STRING(128), allowNull: false })
  declare tokenHash: string;

  @Column({ type: DataType.DATE, allowNull: false })
  declare expiresAt: Date;

  @Column({ type: DataType.DATE, allowNull: true })
  declare revokedAt: Date | null;

  @Default(0)
  @Column({ type: DataType.INTEGER, allowNull: false })
  declare accessCount: number;

  @Default(false)
  @Column({ type: DataType.BOOLEAN, allowNull: false })
  declare isDemoData: boolean;
}
